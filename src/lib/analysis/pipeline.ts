import { createHmac, randomUUID, timingSafeEqual } from 'crypto';
import { createAdminClient } from '../supabase/server';
import { generateText } from 'ai';
import { parseLlmJson } from '../llm-json';
import { models } from '../groq';
import { generateGeminiText } from '../gemini';
import { validateCitedKeyDates } from '../key-dates';
import { stripConfidence } from './coverage';
import { generateNegotiationLanguage } from './negotiation-generator';
import { calculateRiskScore } from './scorer';
import { withTimeout } from './retry';
import { evidenceCoverage } from './evidence';
import { INJECTION_RULE, wrapUntrusted, isRateLimitError, isAbortError, providerErrorText } from '../prompt-guard.ts';
import { analysisEvidenceSnapshot } from '../contract-status';
import {
  activeDailyDeadProviders,
  rateLimitWallDecision,
  routeProvider,
  type DailyDeadMarks,
} from './provider-quota.ts';
import { verifyClaim } from '../claim-verify.ts';
import { analyzeGroup, reduceSummary } from './group-analyzer';
import { extractiveGroupResult } from './extractive';
import { assessIndexing, INCOMPLETE_MESSAGE } from '../indexing-gate';
import {
  groupChunks,
  mergeRisks,
  mergeClauses,
  collectSummaryPoints,
  assembleSummary,
  computeFullCoverage,
  batchClauseDigest,
  mergeChecklistComparisons,
  type MapResult,
} from './map-reduce';
export { batchClauseDigest, mergeChecklistComparisons, CHECKLIST_DIGEST_BATCH_CHARS } from './map-reduce';

export { retryDelayMs } from './retry';

/**
 * Full-coverage background analysis.
 *
 * A long contract cannot be reviewed inside one 60s serverless
 * window at the provider's per-minute token limit, and sampling a
 * subset produced partial reviews (0 risks / missing clauses /
 * placeholder summary when the sampled calls rate-limited).
 *
 * Instead: map-reduce over ALL chunks in resumable slices.
 * - Every chunk is partitioned into a group (map-reduce.ts).
 * - Each slice processes as many groups as fit its time/token
 *   budget, persists progress after every group in
 *   analyses.metadata.state, then chains the next slice through
 *   /api/analyze/continue (background, response already returned).
 * - The status poll also re-kicks a stale slice, so a broken chain
 *   or a closed tab never strands a contract in "processing".
 * - The document only becomes "analyzed" when every group has
 *   completed or exhausted retries; coverage metadata then states
 *   exactly what was reviewed.
 */

const SLICE_BUDGET_MS = 45000;
// A wave may only START with a fresh, realistic window left. The old
// 8s floor let a backoff sleep eat the 55s slice and then launched a
// wave with 5-7s of call timeout: a doomed call that still counted
// as an attempt. Below this window the slice chains a fresh one
// instead (chain delay 0, full 55s), so no group call ever starts
// starved. Applies to the backoff sleep, the map loop and reduce.
const MIN_GROUP_WINDOW_MS = 30000;
const GROUP_CALL_TIMEOUT_MS = 45000;
// Sequential pacing (bundle fix, 16 Dec 2026): one group at a
// time. Parallel waves burst the free-tier minute quotas (Gemini
// RPM, Groq TPM) and manufactured the 429s that terminalised
// groups; Gemini Flash-Lite answers a group in ~6s, so 4 groups
// sequential still fit one 45s slice, and resumable slices cover
// longer contracts without quota stampedes.
const GROUP_CONCURRENCY = 1;
const MAX_RATE_LIMIT_SLICES = 6;
const MAX_GROUP_ATTEMPTS = 3;
// Timeouts/aborts are transient (starved window, provider stall),
// not group failures: they never consume MAX_GROUP_ATTEMPTS. This
// separate, higher cap only stops a group that times out forever
// from burning slices; rotation means it cannot starve the rest.
const MAX_TIMEOUT_ATTEMPTS = 8;
const MAX_REDUCE_ATTEMPTS = 3;
const MAX_SLICES = 60;

interface AnalysisState {
  version: 2;
  phase: 'mapping' | 'reducing' | 'complete';
  groups_total: number;
  next_group: number;
  results: MapResult[];
  attempts: Record<string, number>;
  /** Every wave launch per group, incl. 429/timeout. Rotation key
   *  only (least-tried first); never an exhaustion counter. */
  tries?: Record<string, number>;
  /** Timeout/abort count per group; capped by MAX_TIMEOUT_ATTEMPTS. */
  timeout_attempts?: Record<string, number>;
  failed_groups: number[];
  reduce_attempts: number;
  slices: number;
  /** Consecutive ZERO-PROGRESS rate-limit slices (field name kept
   *  for state compatibility; progress resets it, synthetic Groq
   *  bucket 429s never increment it, retryFailedOnly resets it). */
  rate_limit_slices?: number;
  last_error?: string | null;
  failed_group_reasons?: Record<string, string>;
  /** Completed Groq subgroup parts per group, resumed next slice
   *  instead of discarding finished subgroups on a 429. */
  partial_group_parts?: Record<string, {
    total: number;
    subgroup_chars: number[];
    parts: Record<string, MapResult>;
  }>;
  /** Providers proven daily-quota-dead (provider -> first seen ms).
   *  Remaining groups route to the healthy provider; only BOTH
   *  daily-dead degrades the rest. */
  daily_dead_providers?: DailyDeadMarks;
  last_call_at: number;
  next_attempt_at: number;
  lock_until: number;
  updated_at: string;
  started_at: string;
}

export interface PipelineOptions {
  deadlineMs?: number;
  origin?: string | null;
  reset?: boolean;
  /** Re-run only failed/provisional groups, keep completed results. */
  retryFailedOnly?: boolean;
}

function freshState(groupsTotal: number): AnalysisState {
  const now = new Date().toISOString();
  return {
    version: 2,
    phase: 'mapping',
    groups_total: groupsTotal,
    next_group: 0,
    results: [],
    attempts: {},
    failed_groups: [],
    reduce_attempts: 0,
    slices: 0,
    last_call_at: 0,
    next_attempt_at: 0,
    lock_until: 0,
    updated_at: now,
    started_at: now,
  };
}

/** Internal continuation auth: HMAC of the document id under the
 *  service-role key. No new secret to configure; never exposed to
 *  the browser. */
export function analysisContinuationToken(documentId: string): string {
  return createHmac('sha256', process.env.SUPABASE_SERVICE_ROLE_KEY || '')
    .update(`clauseguard-analysis:${documentId}`)
    .digest('hex');
}

export function verifyContinuationToken(documentId: string, token: string | null): boolean {
  if (!token || !process.env.SUPABASE_SERVICE_ROLE_KEY) return false;
  const expected = Buffer.from(analysisContinuationToken(documentId));
  const given = Buffer.from(token);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

function resolveOrigin(explicit?: string | null): string | null {
  if (explicit) return explicit.replace(/\/$/, '');
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, '');
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return null;
}

async function chainNextSlice(documentId: string, origin: string | null, delayMs = 0): Promise<void> {
  if (!origin) return;
  try {
    const res = await fetch(`${origin}/api/analyze/continue`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-analysis-token': analysisContinuationToken(documentId),
      },
      body: JSON.stringify({ documentId, delayMs }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) console.error(`[Analysis] Continuation chain HTTP ${res.status} for ${documentId} (poll will re-kick)`);
  } catch (err) {
    // Non-fatal: the status poll re-kicks stale processing docs.
    console.error('[Analysis] Continuation chain failed (poll will re-kick):', err);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function runAnalysisPipeline(
  documentId: string,
  optionsOrDeadline: PipelineOptions | number = {},
): Promise<any> {
  const options: PipelineOptions =
    typeof optionsOrDeadline === 'number' ? { deadlineMs: optionsOrDeadline } : optionsOrDeadline;
  const deadlineMs = options.deadlineMs ?? Date.now() + SLICE_BUDGET_MS;
  const origin = resolveOrigin(options.origin);
  const supabase = createAdminClient();

  let doc: any = null;
  {
    const extended = await (supabase.from('documents') as any)
      .select('id, filename, status, page_count, chunk_count, indexed_at, created_at')
      .eq('id', documentId)
      .single();
    if (!extended.error) {
      doc = extended.data;
    } else {
      // Pre-migration-013 column set.
      const legacy = await (supabase.from('documents') as any)
        .select('id, filename, status, page_count, created_at')
        .eq('id', documentId)
        .single();
      if (legacy.error || !legacy.data) {
        throw new Error(`Document not found: ${legacy.error?.message || extended.error?.message || 'Unknown error'}`);
      }
      doc = legacy.data;
    }
  }
  if (!doc) throw new Error('Document not found');

  // Column-pruned: select('*') dragged every 1536-float embedding
  // (and the document raw_text) over the wire on every slice.
  // Paginated: PostgREST silently caps at 1000 rows; a large
  // contract must never report "complete" over a truncated set.
  const chunks: any[] = [];
  let chunkErr: any = null;
  for (let from = 0; ; from += 1000) {
    const { data, error } = await (supabase.from('chunks') as any)
      .select('id, content, clause_title, page_number, chunk_index')
      .eq('document_id', documentId)
      .order('chunk_index')
      .order('id')
      .range(from, from + 999);
    if (error) { chunkErr = error; break; }
    chunks.push(...((data as any[]) || []));
    if (!data || data.length < 1000) break;
  }
  if (chunkErr) {
    throw new Error(`Document chunks not found: ${chunkErr.message}`);
  }
  // Indexing gate: never analyse a partial/orphan document as if it
  // were the whole contract (upload killed mid-insert).
  const indexing = assessIndexing(doc, chunks.length);
  if (indexing.state === 'indexing') {
    return { status: 'indexing', complete: false };
  }
  if (indexing.state === 'stale-indexing' || indexing.state === 'incomplete') {
    await markError(supabase, documentId, INCOMPLETE_MESSAGE);
    return { status: 'error', complete: false, incomplete: true };
  }
  if (chunks.length === 0) {
    throw new Error('Document chunks not found: No chunks');
  }

  const groups = groupChunks(chunks);

  // Existing analysis row carries resumable state between slices.
  const { data: existingRows } = await (supabase.from('analyses') as any)
    .select('id, metadata, summary, risks, clause_analyses, key_dates, overall_risk_score, risk_level, best_practice_comparisons')
    .eq('document_id', documentId)
    .order('created_at', { ascending: false })
    .limit(1);
  let row = (existingRows as any[])?.[0] || null;

  if (doc.status === 'analyzed' && row && !options.reset && !options.retryFailedOnly) {
    return { status: 'analyzed', analysis: row, complete: true };
  }

  let state: AnalysisState =
    !options.reset && row?.metadata?.state?.version === 2
      ? (row.metadata.state as AnalysisState)
      : freshState(groups.length);
  if (options.retryFailedOnly && row?.metadata?.state?.version === 2) {
    // Retry touches ONLY failed/provisional groups: completed group
    // results, attempts history for them and the summary stay.
    state = row.metadata.state as AnalysisState;
    // Evidence survives the retry clearing failed_groups/reasons
    // below: snapshot to the server log before mutating state.
    console.error('[AnalysisEvidence]', JSON.stringify(
      analysisEvidenceSnapshot(row.metadata, documentId, 'retry-failed-only')));
    state.phase = 'mapping';
    state.slices = 0;
    // A user retry starts with a fresh wall budget and fresh
    // provider evidence: the cumulative counter used to carry over
    // so the first scattered 429 on retry re-degraded the same
    // groups, and yesterday's daily-dead mark trapped routing.
    // Persisted subgroup parts are kept: they are finished work.
    state.rate_limit_slices = 0;
    state.daily_dead_providers = {};
    state.lock_until = 0;
    state.next_attempt_at = 0;
    for (const g of state.failed_groups) {
      delete state.attempts[String(g)];
      if (state.tries) delete state.tries[String(g)];
      if (state.timeout_attempts) delete state.timeout_attempts[String(g)];
    }
    // Failed groups currently hold extractive results; mark them
    // provisional so the map loop re-runs exactly those groups.
    state.results = state.results.map((r) =>
      state.failed_groups.includes(r.group_index) ? { ...r, provisional: true } : r,
    );
    state.failed_groups = [];
    if (doc.status === 'analyzed') {
      await (supabase.from('documents') as any).update({ status: 'processing' }).eq('id', documentId);
    }
  }
  // Chunk set changed since state was written (re-upload/version):
  // restart rather than merge results for different sections.
  if (state.groups_total !== groups.length) state = freshState(groups.length);

  const now = Date.now();
  if (!options.reset && state.lock_until > now) {
    return { status: 'processing', complete: false, locked: true, progress: progressOf(state, chunks.length) };
  }
  if (state.slices >= MAX_SLICES) {
    await markError(supabase, documentId, 'Analysis did not complete after repeated background attempts. Your document is saved and Ask still works; please retry analysis.');
    return { status: 'error', complete: false };
  }

  // Atomic claim (migration 013): compare-and-swap on the document
  // row, so two slices can never run at once, double-spend provider
  // quota or overwrite each other's groups. The old lock was
  // check-then-save inside analyses.metadata — a race. Reset/retry
  // force-claims, superseding any older slice (its next renew
  // fails and it stops quietly). Pre-migration, claimAnalysis
  // returns 'unavailable' and the in-state lock above is the
  // degraded fallback.
  const claimToken = randomUUID();
  const claim = await claimAnalysis(
    supabase, documentId, claimToken,
    Boolean(options.reset || options.retryFailedOnly),
  );
  if (claim === 'locked') {
    return { status: 'processing', complete: false, locked: true, progress: progressOf(state, chunks.length) };
  }
  const claimHeld = claim === 'held';
  let claimReleased = false;
  const releaseClaim = async () => {
    if (!claimHeld || claimReleased) return;
    claimReleased = true;
    await (supabase.from('documents') as any)
      .update({ analysis_lock_until: new Date(0).toISOString() })
      .eq('id', documentId)
      .eq('analysis_lock_token', claimToken);
  };

  state.slices += 1;
  state.lock_until = now + 55000;
  state.updated_at = new Date().toISOString();

  await (supabase.from('documents') as any)
    .update({ status: 'processing', error_message: null })
    .eq('id', documentId);
  if (options.reset && row) {
    // The row delete below destroys failure evidence; log it first.
    console.error('[AnalysisEvidence]', JSON.stringify(
      analysisEvidenceSnapshot(row.metadata, documentId, 'reset')));
    await (supabase.from('analyses') as any).delete().eq('document_id', documentId);
    row = null;
  }

  // Generation guard: a Retry (reset) starts a new state while an
  // older slice may still be running. The older slice must not
  // overwrite the new run's progress when it next saves.
  const generation = state.started_at;
  const saveProgress = async (finalFields?: Record<string, any>) => {
    if (claimHeld) {
      const renewed = await renewAnalysisClaim(supabase, documentId, claimToken);
      if (!renewed) throw new Error('ANALYSIS_SUPERSEDED');
    }
    if (row?.id) {
      const { data: current } = await (supabase.from('analyses') as any)
        .select('id, metadata')
        .eq('document_id', documentId)
        .order('created_at', { ascending: false })
        .limit(1);
      const currentGeneration = (current as any[])?.[0]?.metadata?.state?.started_at;
      if (currentGeneration && currentGeneration !== generation) {
        throw new Error('ANALYSIS_SUPERSEDED');
      }
    }
    state.updated_at = new Date().toISOString();
    const merged = mergeAll(state, chunks, groups);
    const completedGroups = groups.filter((g) =>
      state.results.some((r) => r.group_index === g.index && !r.provisional));
    const evCoverage = evidenceCoverage(completedGroups.length ? completedGroups : groups);
    const coverage = computeFullCoverage({
      chunks,
      groupsTotal: groups.length,
      completedChunkIds: state.results.filter((r) => !r.provisional).flatMap((r) => r.chunk_ids),
      failedGroups: state.failed_groups.length,
      evidenceCoveragePercent: evCoverage.coverage_percent,
      evidenceChars: evCoverage.evidence_chars,
      sourceChars: evCoverage.source_chars,
    });
    const fields: Record<string, any> = {
      document_id: documentId,
      summary: merged.summary,
      overall_risk_score: merged.score,
      risk_level: merged.risk_level,
      risks: merged.risks,
      clause_analyses: merged.clauses,
      best_practice_comparisons: merged.comparisons,
      key_dates: merged.key_dates,
      metadata: {
        state,
        progress: progressOf(state, chunks.length),
        chunks_total: chunks.length,
        coverage,
        coverage_complete: state.phase === 'complete' && coverage.coverage_complete,
        coverage_note:
          state.phase === 'complete'
            ? coverage.coverage_note
            : `Instant preview ready for all sections; detailed analysis ${state.results.filter((r) => !r.provisional).length} of ${groups.length} section groups complete.`,
        failed_steps: state.failed_groups.map((g) => `group_${g}`),
        degraded: state.failed_groups.length > 0,
        degraded_groups: state.failed_groups,
        failed_group_reasons: state.failed_group_reasons || {},
        last_error: state.last_error || null,
        completed_at: state.phase === 'complete' ? new Date().toISOString() : null,
      },
      ...finalFields,
    };
    // Upsert on the unique document_id index (migration 012): the
    // first-insert race between concurrent slices used to crash on
    // that index. Fall back to update/insert only when the index
    // is not there yet.
    const upserted = await (supabase.from('analyses') as any)
      .upsert(fields, { onConflict: 'document_id' })
      .select()
      .single();
    if (!upserted.error) {
      row = upserted.data;
      return row;
    }
    if (row?.id) {
      const { data, error } = await (supabase.from('analyses') as any)
        .update(fields)
        .eq('id', row.id)
        .select()
        .single();
      if (error) throw new Error(`Failed to save analysis progress: ${error.message}`);
      row = data;
    } else {
      const { data, error } = await (supabase.from('analyses') as any)
        .insert(fields)
        .select()
        .single();
      if (error) throw new Error(`Failed to save analysis progress: ${error.message}`);
      row = data;
    }
    return row;
  };

  // Honour a provider backoff recorded by the previous slice.
  // Sleep it inside this slice ONLY if a fresh wave window
  // (MIN_GROUP_WINDOW_MS) still remains afterwards; otherwise
  // chain a delayed fresh slice. Sleeping first and launching a
  // 5-7s doomed wave was the starved-window defect.
  try {
  if (state.next_attempt_at > Date.now()) {
    const wait = state.next_attempt_at - Date.now();
    if (wait <= deadlineMs - Date.now() - MIN_GROUP_WINDOW_MS) {
      await sleep(wait);
    } else {
      state.lock_until = 0;
      state.slices = Math.max(0, state.slices - 1);
      await saveProgress();
      await releaseClaim();
      await chainNextSlice(documentId, origin, Math.min(wait, 20000));
      return { status: 'processing', complete: false, progress: progressOf(state, chunks.length) };
    }
  }
  } catch (error: any) {
    await releaseClaim();
    if (String(error?.message || error) === 'ANALYSIS_SUPERSEDED') {
      return { status: 'processing', complete: false, superseded: true };
    }
    throw error;
  }

  try {
    // PROGRESSIVE: seed an instant extractive review of EVERY group
    // first (seconds, no LLM), so the user sees full-document risks/
    // clauses immediately; LLM results replace groups as they land.
    if (state.phase === 'mapping' && state.results.length === 0) {
      state.results = groups.map((g) => extractiveGroupResult(g, true));
    }
    await saveProgress();

    // Reconcile a completed analysis whose final status write was
    // lost (function killed between saveProgress and the documents
    // update). Without this, phase='complete' fell through map and
    // reduce, chained another slice, and the document stayed in
    // "processing" forever.
    if (state.phase === 'complete') {
      const { error: statusErr } = await (supabase.from('documents') as any)
        .update({ status: 'analyzed', error_message: null })
        .eq('id', documentId);
      if (statusErr) throw new Error(`Failed to mark document analyzed: ${statusErr.message}`);
      await releaseClaim();
      return { status: 'analyzed', complete: true, analysis: row };
    }

    // ---- MAP: parallel waves until the slice budget runs out ----
    const finished = () =>
      new Set(state.results.filter((r) => !r.provisional).map((r) => r.group_index));
    const degradeRemaining = (reason: string) => {
      for (const g of groups) {
        if (finished().has(g.index)) continue;
        state.failed_groups = [...new Set([...state.failed_groups, g.index])];
        state.results = [...state.results.filter((r) => r.group_index !== g.index), extractiveGroupResult(g)];
        if (!state.failed_group_reasons?.[String(g.index)]) {
          // Never-attempted groups must not read as attempted-and-
          // failed: say so in the recorded reason.
          const tried = (state.tries?.[String(g.index)] ?? state.attempts[String(g.index)] ?? 0) > 0
            || Boolean(state.partial_group_parts?.[String(g.index)]);
          state.failed_group_reasons = {
            ...(state.failed_group_reasons || {}),
            [String(g.index)]: tried ? reason : `Not attempted before analysis stopped: ${reason}`,
          };
        }
      }
    };
    while (state.phase === 'mapping') {
      const done = finished();
      const pending = groups.filter((g) => !done.has(g.index));
      state.next_group = pending.length ? pending[0].index : groups.length;
      if (!pending.length) break;
      if (deadlineMs - Date.now() < MIN_GROUP_WINDOW_MS) break;
      // Both providers already proven daily-dead in an earlier
      // slice: no call can succeed today, degrade without burning
      // quota. (Retry clears the marks, so a user retry retests.)
      if (activeDailyDeadProviders(state.daily_dead_providers).length >= 2) {
        console.error('[Analysis] Both providers daily-quota-dead; completing remaining groups extractive/degraded.');
        degradeRemaining('Both providers daily quota exhausted');
        await saveProgress();
        break;
      }

      // Route around a daily-dead provider to the healthy one.
      // Groq-only waves run one group at a time: parallel Groq
      // groups compete for the same TPM bucket and manufacture
      // synthetic 429s (subgroup pairs are sized for one group).
      const dailyDead = activeDailyDeadProviders(state.daily_dead_providers);
      const waveSize = dailyDead.includes('gemini') && !dailyDead.includes('groq') ? 1 : GROUP_CONCURRENCY;
      // Fair rotation: least-tried groups first (never-attempted
      // before any retry), index as tiebreak. The old
      // pending.slice(0, waveSize) always took the first groups,
      // so a timing-out head group starved groups 3-4 until the
      // wall marked them failed without a single attempt.
      const triesOf = (index: number) =>
        state.tries?.[String(index)] ?? state.attempts[String(index)] ?? 0;
      const wave = [...pending]
        .sort((a, b) => triesOf(a.index) - triesOf(b.index) || a.index - b.index)
        .slice(0, waveSize);
      state.tries = { ...(state.tries || {}) };
      for (const g of wave) state.tries[String(g.index)] = triesOf(g.index) + 1;
      state.last_call_at = Date.now();
      let newSubgroupParts = 0;
      const outcomes = await Promise.allSettled(
        wave.map((group) => {
          const preferred = 'gemini' as const;
          const provider = routeProvider(preferred, state.daily_dead_providers);
          const partial = state.partial_group_parts?.[String(group.index)];
          return withTimeout(
            (signal) => analyzeGroup(group, provider, signal, 0, {
              resumeParts: partial?.parts,
              resumeSubgroupChars: partial?.subgroup_chars,
              onPart: (index, total, result, subgroupChars) => {
                newSubgroupParts += 1;
                const existing = state.partial_group_parts?.[String(group.index)];
                state.partial_group_parts = {
                  ...(state.partial_group_parts || {}),
                  [String(group.index)]: {
                    total,
                    subgroup_chars: subgroupChars,
                    parts: { ...(existing?.parts || {}), [String(index)]: result },
                  },
                };
              },
            }),
            Math.min(GROUP_CALL_TIMEOUT_MS, Math.max(5000, deadlineMs - Date.now() - 8000)),
            `group_${group.index}`,
          );
        }),
      );

      let rateLimited = false;
      let waveProgress = newSubgroupParts > 0;
      const rateLimitErrors: any[] = [];
      const succeededProviders = new Set<string>();
      outcomes.forEach((outcome, i) => {
        const group = wave[i];
        if (outcome.status === 'fulfilled') {
          const result = outcome.value;
          state.results = [...state.results.filter((r) => r.group_index !== group.index), result];
          state.next_attempt_at = 0;
          waveProgress = true;
          if (result.provider) succeededProviders.add(result.provider);
          // Success clears the recorded failure reason and the
          // persisted subgroup parts: a stale reason on a completed
          // group read as still-failed in metadata/diagnosis.
          if (state.failed_group_reasons) delete state.failed_group_reasons[String(group.index)];
          if (state.partial_group_parts) delete state.partial_group_parts[String(group.index)];
          state.failed_groups = state.failed_groups.filter((g) => g !== group.index);
          console.log(`[Analysis] Group ${group.index + 1}/${groups.length} done (${result.risks.length} risks, ${result.clauses.length} clauses, ${result.key_dates.length} dates)`);
          return;
        }
        const err: any = outcome.reason;
        // Persist completed Groq subgroups carried on the error so
        // the next slice resumes the remaining subgroups. New parts
        // are wave progress even when the group is not finished.
        if (err?.partialParts && Object.keys(err.partialParts).length > 0) {
          const existing = state.partial_group_parts?.[String(group.index)];
          const mergedParts = { ...(existing?.parts || {}), ...err.partialParts };
          if (Object.keys(mergedParts).length > Object.keys(existing?.parts || {}).length) {
            waveProgress = true;
          }
          state.partial_group_parts = {
            ...(state.partial_group_parts || {}),
            [String(group.index)]: {
              total: err.partialTotal || existing?.total || Object.keys(mergedParts).length,
              subgroup_chars: err.partialSubgroupChars || existing?.subgroup_chars || [],
              parts: mergedParts,
            },
          };
        }
        // A 429 is a provider minute-window, not a failed attempt:
        // it requeues with backoff and never exhausts the group
        // (three 429s used to permanently fail a group). A timeout/
        // abort is likewise transient (starved window or provider
        // stall), not evidence the group cannot be analysed: three
        // timeouts used to permanently fail a group that may never
        // have had a fair window. Timeouts have their own higher
        // cap; slice cap still bounds total work.
        const rateLimitedErr = isRateLimit(err);
        const timeoutErr = !rateLimitedErr && (isAbortError(err) || isTimeoutError(err));
        const transientErr = rateLimitedErr || timeoutErr;
        const attempts = transientErr
          ? (state.attempts[String(group.index)] || 0)
          : (state.attempts[String(group.index)] || 0) + 1;
        state.attempts[String(group.index)] = attempts;
        const timeoutAttempts = timeoutErr
          ? (state.timeout_attempts?.[String(group.index)] || 0) + 1
          : (state.timeout_attempts?.[String(group.index)] || 0);
        if (timeoutErr) {
          state.timeout_attempts = { ...(state.timeout_attempts || {}), [String(group.index)]: timeoutAttempts };
        }
        console.error(`[Analysis] Group ${group.index} attempt ${attempts}${rateLimitedErr ? ' (rate limited, not counted)' : timeoutErr ? ` (timeout ${timeoutAttempts}/${MAX_TIMEOUT_ATTEMPTS}, not counted)` : ''} failed: ${err?.message || err}`);
        // Persist the reason in state/metadata: console logs are
        // unreachable (Vercel scope) and the row is deleted with the
        // contract, so without this every failure was undiagnosable.
        state.failed_group_reasons = { ...(state.failed_group_reasons || {}), [String(group.index)]: providerErrorText(err).slice(0, 300) };
        state.last_error = providerErrorText(err).slice(0, 500);
        if (rateLimitedErr) { rateLimited = true; rateLimitErrors.push(err); }
        if ((!transientErr && attempts >= MAX_GROUP_ATTEMPTS)
          || timeoutAttempts >= MAX_TIMEOUT_ATTEMPTS) {
          // Exhausted: honest extractive result (not empty, not
          // provisional), recorded as failed, other groups continue.
          state.failed_groups = [...new Set([...state.failed_groups, group.index])];
          // Deterministic extractive result, not an empty one: keyword
          // risks with exact quotes + section-opening summary points,
          // so quota exhaustion never reads as "0 risks" on a contract
          // full of uncapped liability. Still recorded as failed.
          state.results = [
            ...state.results.filter((r) => r.group_index !== group.index),
            extractiveGroupResult(group),
          ];
        }
        // Otherwise the provisional result stays visible and the
        // group is retried in a later wave/slice — one failure no
        // longer aborts the whole analysis (the old behaviour).
      });

      // A provider that just succeeded is not daily-dead, whatever
      // an earlier slice recorded. Clearing happens before the wall
      // decision merges this wave's daily evidence, so a provider
      // that died DURING this wave still gets marked.
      if (succeededProviders.size && state.daily_dead_providers) {
        const marks = { ...state.daily_dead_providers };
        for (const provider of succeededProviders) delete marks[provider as 'gemini' | 'groq'];
        state.daily_dead_providers = marks;
      }

      // Wall decision (provider-quota.ts): the counter counts only
      // consecutive zero-progress slices, synthetic bucket 429s
      // never increment it, and remaining groups degrade only when
      // BOTH providers are daily-dead or the zero-progress wall is
      // hit. daily+minute requeues on the healthy provider's
      // minute window and later waves route around the dead one.
      const wall = rateLimited
        ? rateLimitWallDecision({
            errors: rateLimitErrors,
            priorDailyDead: state.daily_dead_providers,
            waveProgress,
            priorSlices: state.rate_limit_slices || 0,
            maxSlices: MAX_RATE_LIMIT_SLICES,
          })
        : null;
      if (wall) {
        state.rate_limit_slices = wall.nextSlices;
        state.daily_dead_providers = wall.dailyDead;
      } else if (waveProgress) {
        state.rate_limit_slices = 0;
      }

      state.lock_until = Date.now() + 55000;
      await saveProgress();

      if (rateLimited && wall && finished().size < groups.length) {
        const dailyQuota = wall.bothProvidersDaily;
        state.last_error = providerErrorText(rateLimitErrors[0] || 'rate limited').slice(0, 500);
        if (wall.degrade) {
          console.error(`[Analysis] Rate-limit wall (${dailyQuota ? 'both providers daily quota' : `${state.rate_limit_slices} zero-progress slices`}); completing remaining groups extractive/degraded.`);
          degradeRemaining(dailyQuota
            ? 'Both providers daily quota exhausted'
            : 'Rate-limit wall: repeated zero-progress slices');
          state.next_attempt_at = 0;
          await saveProgress();
          break;
        }
        const wait = wall.waitMs;
        state.next_attempt_at = Date.now() + wait;
        state.lock_until = 0;
        await saveProgress();
        await releaseClaim();
        await chainNextSlice(documentId, origin, Math.min(wait, 20000));
        return { status: 'processing', complete: false, progress: progressOf(state, chunks.length) };
      }
    }
    {
      const done = finished();
      const pending = groups.filter((g) => !done.has(g.index));
      state.next_group = pending.length ? pending[0].index : groups.length;
    }

    if (state.phase === 'mapping' && state.next_group >= groups.length) {
      state.phase = 'reducing';
      await saveProgress();
    }

    // ---- REDUCE: summary + checklist comparisons + negotiation ----
    if (state.phase === 'reducing') {
      if (deadlineMs - Date.now() < MIN_GROUP_WINDOW_MS && state.reduce_attempts === 0) {
        // Fresh slice for the reduce calls rather than squeezing
        // them into the tail of the map budget (the old failure).
        state.lock_until = 0;
        await saveProgress();
        await releaseClaim();
        await chainNextSlice(documentId, origin);
        return { status: 'processing', complete: false, progress: progressOf(state, chunks.length) };
      }
      const merged = mergeAll(state, chunks, groups);
      const points = collectSummaryPoints(state.results);
      let summary = merged.summary;
      let comparisons: any[] = [];
      let risks = merged.risks;
      const failedSteps: string[] = [];
      state.last_call_at = Date.now();

      // Reduce calls in parallel (was 3 sequential + pacing gap).
      // Each has a deterministic fallback, so one failure never
      // requeues the whole reduce phase.
      const reduceTimeout = Math.min(40000, Math.max(5000, deadlineMs - Date.now() - 8000));
      const [summaryRes, comparisonsRes, negotiationRes] = await Promise.allSettled([
        withTimeout(
          (signal) => reduceSummary(points, risks.map((r: any) => r.title), signal),
          reduceTimeout,
          'reduce_summary',
        ),
        withTimeout(
          (signal) => compareClausesWithChecklist(supabase, merged.clauses, signal),
          reduceTimeout,
          'comparisons',
        ),
        risks.length > 0
          ? withTimeout(
              (signal) => generateNegotiationLanguage(risks, chunks, signal),
              reduceTimeout,
              'negotiation',
            )
          : Promise.resolve(risks),
      ]);
      // 429s in reduce do not count as a reduce attempt: the
      // deterministic fallbacks complete the phase degraded and
      // labelled, instead of looping slices into the same window.
      const reduceRateLimited = [summaryRes, comparisonsRes, negotiationRes]
        .some((r) => r.status === 'rejected' && isRateLimit(r.reason));
      if (!reduceRateLimited) state.reduce_attempts += 1;
      if (summaryRes.status === 'fulfilled') summary = summaryRes.value;
      else { console.error('[Analysis] Reduce summary failed, assembled summary used:', summaryRes.reason?.message); failedSteps.push('reduce_summary'); }
      if (comparisonsRes.status === 'fulfilled') comparisons = comparisonsRes.value;
      else { console.error('[Analysis] Checklist comparison failed:', comparisonsRes.reason?.message); failedSteps.push('comparisons'); }
      if (negotiationRes.status === 'fulfilled') risks = stripConfidence(negotiationRes.value as any);
      else { console.error('[Analysis] Negotiation language failed:', negotiationRes.reason?.message); failedSteps.push('negotiation'); }

      state.phase = 'complete';
      state.lock_until = 0;
      state.next_attempt_at = 0;
      const { score, risk_level } = calculateRiskScore(risks as any, {
        degraded: state.failed_groups.length > 0 || failedSteps.length > 0,
        failedGroups: state.failed_groups.length,
      });
      const saved = await saveProgress({
        summary,
        risks,
        best_practice_comparisons: stripConfidence(comparisons),
        overall_risk_score: score,
        risk_level,
      });
      // saveProgress recomputes metadata from state; append reduce failures.
      await (supabase.from('analyses') as any)
        .update({
          metadata: {
            ...(saved.metadata || {}),
            failed_steps: [
              ...state.failed_groups.map((g) => `group_${g}`),
              ...failedSteps,
            ],
            degraded: state.failed_groups.length > 0 || failedSteps.length > 0,
            has_negotiation_language: risks.some((r: any) => r.negotiation),
          },
        })
        .eq('id', saved.id);

      const { error: statusErr } = await (supabase.from('documents') as any)
        .update({ status: 'analyzed', error_message: null })
        .eq('id', documentId);
      if (statusErr) throw new Error(`Failed to mark document analyzed: ${statusErr.message}`);
      console.log(`[Analysis] Complete for ${documentId}: ${groups.length} groups, ${risks.length} risks, ${merged.clauses.length} clauses, ${merged.key_dates.length} key dates, failed groups ${state.failed_groups.length}`);
      await releaseClaim();
      return { status: 'analyzed', complete: true, analysis: saved };
    }

    // More groups remain: chain the next background slice.
    state.lock_until = 0;
    await saveProgress();
    await releaseClaim();
    await chainNextSlice(documentId, origin);
    return { status: 'processing', complete: false, progress: progressOf(state, chunks.length) };
  } catch (error: any) {
    if (String(error?.message || error) === 'ANALYSIS_SUPERSEDED') {
      console.log('[Analysis] Slice superseded by a newer run; stopping quietly.');
      await releaseClaim();
      return { status: 'processing', complete: false, superseded: true };
    }
    console.error('[Analysis] Slice error:', error);
    // Progress is already persisted per group; keep the document
    // processing and let the chain/poll retry instead of flipping
    // a nearly-finished review to error.
    try {
      state.lock_until = 0;
      state.next_attempt_at = Date.now() + 15000;
      await saveProgress();
      await releaseClaim();
      await chainNextSlice(documentId, origin);
    } catch (saveErr) {
      console.error('[Analysis] Could not persist slice error state:', saveErr);
      await markError(supabase, documentId, 'Analysis failed. Your document is saved and Ask still works; please retry analysis.');
    }
    await releaseClaim();
    return { status: 'processing', complete: false, progress: progressOf(state, chunks.length) };
  }
}

function progressOf(state: AnalysisState, chunksTotal: number) {
  const finishedResults = state.results.filter((r) => !r.provisional);
  const finishedGroups = new Set(finishedResults.map((r) => r.group_index));
  const failed = new Set(state.failed_groups);
  const chunksReviewed = new Set(finishedResults.flatMap((r) => r.chunk_ids)).size;
  // Subgroup credit: completed Groq subgroups of an unfinished
  // group are real progress. Counting finished groups only showed
  // 0% for minutes while subgroups landed one by one.
  let partialCredit = 0;
  let subgroupsDone = 0;
  let subgroupsTotal = 0;
  for (const [groupIndex, partial] of Object.entries(state.partial_group_parts || {})) {
    if (finishedGroups.has(Number(groupIndex)) || !partial?.total) continue;
    const done = Math.min(Object.keys(partial.parts || {}).length, partial.total);
    subgroupsDone += done;
    subgroupsTotal += partial.total;
    partialCredit += done / partial.total;
  }
  const rawPercent = state.groups_total
    ? Math.round(((finishedResults.length + partialCredit) / state.groups_total) * 100)
    : 0;
  return {
    phase: state.phase,
    groups_done: finishedResults.length,
    // Detailed = finished and not extractive-fallback failed;
    // groups_done alone counted failed groups as done.
    detailed_groups: finishedResults.filter((r) => !failed.has(r.group_index)).length,
    failed_groups: state.failed_groups.length,
    groups_total: state.groups_total,
    subgroups_done: subgroupsDone,
    subgroups_total: subgroupsTotal,
    // Instant extractive preview covers every group from second one.
    preview_ready: state.results.length >= state.groups_total && state.groups_total > 0,
    chunks_reviewed: chunksReviewed,
    chunks_total: chunksTotal,
    // Never 100% before the phase actually completes.
    percent: state.phase === 'complete' ? 100 : Math.min(99, rawPercent),
    updated_at: state.updated_at,
  };
}

function mergeAll(state: AnalysisState, chunks: any[], groups: ReturnType<typeof groupChunks> = []) {
  const risks = stripConfidence(mergeRisks(state.results));
  const clauses = stripConfidence(mergeClauses(state.results, chunks));
  const key_dates = validateCitedKeyDates(
    state.results.flatMap((r) => r.key_dates || []),
    chunks,
  );
  const points = collectSummaryPoints(state.results);
  const provisional = state.results.filter((r) => r.provisional).length;
  const degraded = state.failed_groups.length > 0 || provisional > 0;
  const completedGroups = groups.filter((g) =>
    state.results.some((r) => r.group_index === g.index && !r.provisional));
  const coveragePercent = groups.length
    ? evidenceCoverage(completedGroups.length ? completedGroups : groups).coverage_percent
    : undefined;
  const summary = assembleSummary({
    points, risks, clauses, chunks,
    degraded,
    failedGroups: state.failed_groups.length,
    coveragePercent,
  });
  const { score, risk_level } = calculateRiskScore(risks as any, {
    degraded,
    failedGroups: state.failed_groups.length,
    coveragePercent,
  });
  return { risks, clauses, key_dates, summary, score, risk_level, comparisons: [] as any[] };
}

function isRateLimit(err: any): boolean {
  return isRateLimitError(err);
}

/** Timeout = provider window, not a failed attempt (bundle fix). */
export function isTimeoutError(err: any): boolean {
  const msg = String(err?.message || err || '');
  return /timed out|timeout|ETIMEDOUT|deadline exceeded/i.test(msg)
    || err?.name === 'TimeoutError';
}

const ANALYSIS_LOCK_MS = 70000;
let warnedMissingClaimColumns = false;

function isMissingClaimSchema(error: any): boolean {
  const code = String(error?.code || '');
  return code === '42703' || code === 'PGRST204' ||
    /analysis_lock|column .* does not exist|Could not find the .* column/i.test(String(error?.message || ''));
}

/** Compare-and-swap claim on the document row. */
async function claimAnalysis(
  supabase: any, documentId: string, token: string, force: boolean,
): Promise<'held' | 'locked' | 'unavailable'> {
  let query = (supabase.from('documents') as any)
    .update({
      analysis_lock_token: token,
      analysis_lock_until: new Date(Date.now() + ANALYSIS_LOCK_MS).toISOString(),
    })
    .eq('id', documentId);
  if (!force) {
    query = query.or(
      `analysis_lock_until.is.null,analysis_lock_until.lt.${new Date().toISOString()}`,
    );
  }
  const { data, error } = await query.select('id');
  if (error) {
    if (isMissingClaimSchema(error)) {
      if (!warnedMissingClaimColumns) {
        warnedMissingClaimColumns = true;
        console.error('[Analysis] analysis_lock columns missing (migration 013 not applied); using in-state lock fallback.');
      }
      return 'unavailable';
    }
    console.error('[Analysis] Claim failed, proceeding with in-state lock:', error);
    return 'unavailable';
  }
  return data && data.length > 0 ? 'held' : 'locked';
}

async function renewAnalysisClaim(supabase: any, documentId: string, token: string): Promise<boolean> {
  const { data, error } = await (supabase.from('documents') as any)
    .update({ analysis_lock_until: new Date(Date.now() + ANALYSIS_LOCK_MS).toISOString() })
    .eq('id', documentId)
    .eq('analysis_lock_token', token)
    .select('id');
  if (error) return isMissingClaimSchema(error);
  return Boolean(data && data.length > 0);
}

async function markError(supabase: any, documentId: string, message: string) {
  await (supabase.from('documents') as any)
    .update({ status: 'error', error_message: message })
    .eq('id', documentId);
}

/**
 * Checklist comparison over the merged clause analyses, batched
 * (brutal-test fix): the digest used to truncate at 6,000 chars,
 * so late clauses (governing law, notices) were cut and "missing"
 * verdicts were made blind. The digest is now batched; a topic is
 * "missing" only if every batch says missing, and aligned/deviant
 * evidence from any batch wins. Checklist + digest are UNTRUSTED
 * delimited data (plain_english is second-order model output);
 * contract_stance is claim-verified against the digest/checklist
 * or labelled unverified.
 */
async function compareClausesWithChecklist(supabase: any, clauses: any[], signal?: AbortSignal): Promise<any[]> {
  const { data: bpsData } = await (supabase.from('knowledge_base') as any)
    .select('title, content, metadata')
    .eq('category', 'best_practice')
    .order('title')
    .limit(5);
  const bps = (bpsData as any[]) || [];
  if (bps.length === 0 || clauses.length === 0) return [];

  const checklistText = bps.map((bp: any) => `${bp.title}: ${bp.content}`).join('\n');
  const sourceTitles = new Set(bps.map((bp: any) => String(bp.title || '').trim().toLowerCase()));
  const digestBatches = batchClauseDigest(clauses);
  const batchResults: any[][] = [];

  for (const clauseDigest of digestBatches) {
    const prompt = `Compare this contract only to the supplied internal checklist items, using the clause-by-clause digest below (one batch of the titled sections). Do not claim they are industry standards or market practice. Mark a checklist topic "missing" only if no clause in this digest batch addresses it; other batches are checked separately.

${INJECTION_RULE}

For each comparison, provide:
1. topic: The subject of comparison
2. contract_stance: What the contract actually says
3. best_practice: The supplied checklist wording, without adding external standards
4. alignment: "aligned", "deviant", or "missing"
5. source_title: Exact title of the supplied checklist item
6. deviation_severity: "minor", "moderate", or "severe"

Respond as JSON array using exact lowercase keys. Do not output markdown code blocks.

CHECKLIST:
${wrapUntrusted('CHECKLIST', checklistText)}

CLAUSE DIGEST:
${wrapUntrusted('CONTRACT', clauseDigest)}
`;
    let text: string;
    try {
      text = await generateGeminiText(prompt, { json: true, maxOutputTokens: 700, signal });
    } catch (err) {
      if (signal?.aborted) throw err;
      const result = await generateText({
        model: models.fast, prompt, maxTokens: 1200, temperature: 0,
        maxRetries: 0, abortSignal: signal,
        providerOptions: { groq: { reasoningEffort: 'low' } },
      } as any);
      if (result.finishReason === 'length') throw new Error('Checklist response truncated (finishReason length)');
      text = result.text;
    }
    const comparisons = parseLlmJson<any[]>(text);
    if (!Array.isArray(comparisons)) continue;
    batchResults.push(
      comparisons
        .filter(
          (comp) =>
            comp &&
            ['aligned', 'deviant', 'missing'].includes(comp.alignment) &&
            typeof comp.source_title === 'string' &&
            sourceTitles.has(comp.source_title.trim().toLowerCase()),
        )
        .map((comp) => {
          delete comp.industry_standard;
          if (!comp.deviation_severity) {
            comp.deviation_severity =
              comp.alignment === 'aligned' ? 'minor' : comp.alignment === 'missing' ? 'severe' : 'moderate';
          }
          const stanceVerdict = verifyClaim(
            String(comp.contract_stance || ''),
            `${clauseDigest} ${checklistText}`,
            { minOverlap: 0 },
          );
          comp.verified = stanceVerdict.hardFailures.length === 0;
          comp.verification_status = comp.verified ? 'verified' : 'unverified';
          if (!comp.verified) comp.verification_reasons = stanceVerdict.hardFailures;
          return comp;
        }),
    );
  }
  return mergeChecklistComparisons(batchResults);
}
