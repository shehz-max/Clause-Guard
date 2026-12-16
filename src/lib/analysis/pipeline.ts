import { createHmac, timingSafeEqual } from 'crypto';
import { createAdminClient } from '../supabase/server';
import { generateText } from 'ai';
import { parseLlmJson } from '../llm-json';
import { models } from '../groq';
import { generateGeminiText } from '../gemini';
import { validateCitedKeyDates } from '../key-dates';
import { stripConfidence } from './coverage';
import { generateNegotiationLanguage } from './negotiation-generator';
import { calculateRiskScore } from './scorer';
import { retryDelayMs, withTimeout } from './retry';
import { analyzeGroup, reduceSummary } from './group-analyzer';
import { extractiveGroupResult } from './extractive';
import {
  groupChunks,
  mergeRisks,
  mergeClauses,
  collectSummaryPoints,
  assembleSummary,
  computeFullCoverage,
  type MapResult,
} from './map-reduce';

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

const SLICE_BUDGET_MS = 50000;
const MIN_GROUP_WINDOW_MS = 8000;
const GROUP_CALL_TIMEOUT_MS = 45000;
// Speed architecture: groups run in parallel waves, no artificial
// pacing gap. The old sequential loop + 7-8s gap made a 14-page
// contract take 8-10 minutes; 3 groups in one parallel wave is
// one LLM latency (~5-15s). Provider 429s requeue only that group.
const GROUP_CONCURRENCY = 4;
const MAX_GROUP_ATTEMPTS = 3;
const MAX_REDUCE_ATTEMPTS = 3;
const MAX_SLICES = 60;

interface AnalysisState {
  version: 2;
  phase: 'mapping' | 'reducing' | 'complete';
  groups_total: number;
  next_group: number;
  results: MapResult[];
  attempts: Record<string, number>;
  failed_groups: number[];
  reduce_attempts: number;
  slices: number;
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
    await fetch(`${origin}/api/analyze/continue`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-analysis-token': analysisContinuationToken(documentId),
      },
      body: JSON.stringify({ documentId, delayMs }),
      signal: AbortSignal.timeout(8000),
    });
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

  const { data: documentData, error: docErr } = await (supabase.from('documents') as any)
    .select('id, filename, status, page_count')
    .eq('id', documentId)
    .single();
  const doc = documentData as any;
  if (docErr || !doc) throw new Error(`Document not found: ${docErr?.message || 'Unknown error'}`);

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
  if (chunkErr || chunks.length === 0) {
    throw new Error(`Document chunks not found: ${chunkErr?.message || 'No chunks'}`);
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
    state.phase = 'mapping';
    state.slices = 0;
    state.lock_until = 0;
    state.next_attempt_at = 0;
    for (const g of state.failed_groups) delete state.attempts[String(g)];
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

  state.slices += 1;
  state.lock_until = now + 55000;
  state.updated_at = new Date().toISOString();

  await (supabase.from('documents') as any)
    .update({ status: 'processing', error_message: null })
    .eq('id', documentId);
  if (options.reset && row) {
    await (supabase.from('analyses') as any).delete().eq('document_id', documentId);
    row = null;
  }

  // Generation guard: a Retry (reset) starts a new state while an
  // older slice may still be running. The older slice must not
  // overwrite the new run's progress when it next saves.
  const generation = state.started_at;
  const saveProgress = async (finalFields?: Record<string, any>) => {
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
    const merged = mergeAll(state, chunks);
    const coverage = computeFullCoverage({
      chunks,
      groupsTotal: groups.length,
      completedChunkIds: state.results.filter((r) => !r.provisional).flatMap((r) => r.chunk_ids),
      failedGroups: state.failed_groups.length,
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
        completed_at: state.phase === 'complete' ? new Date().toISOString() : null,
      },
      ...finalFields,
    };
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
  if (state.next_attempt_at > Date.now()) {
    const wait = state.next_attempt_at - Date.now();
    if (wait <= deadlineMs - Date.now() - MIN_GROUP_WINDOW_MS) {
      await sleep(wait);
    } else {
      state.lock_until = 0;
      await saveProgress();
      await chainNextSlice(documentId, origin, Math.min(wait, 45000));
      return { status: 'processing', complete: false, progress: progressOf(state, chunks.length) };
    }
  }

  try {
    // PROGRESSIVE: seed an instant extractive review of EVERY group
    // first (seconds, no LLM), so the user sees full-document risks/
    // clauses immediately; LLM results replace groups as they land.
    if (state.phase === 'mapping' && state.results.length === 0) {
      state.results = groups.map((g) => extractiveGroupResult(g, true));
    }
    await saveProgress();

    // ---- MAP: parallel waves until the slice budget runs out ----
    const finished = () =>
      new Set(state.results.filter((r) => !r.provisional).map((r) => r.group_index));
    while (state.phase === 'mapping') {
      const done = finished();
      const pending = groups.filter((g) => !done.has(g.index));
      state.next_group = pending.length ? pending[0].index : groups.length;
      if (!pending.length) break;
      if (deadlineMs - Date.now() < MIN_GROUP_WINDOW_MS) break;

      const wave = pending.slice(0, GROUP_CONCURRENCY);
      state.last_call_at = Date.now();
      const outcomes = await Promise.allSettled(
        wave.map((group) =>
          withTimeout(
            () => analyzeGroup(group, group.index % 2 === 0 ? 'gemini' : 'groq'),
            Math.min(GROUP_CALL_TIMEOUT_MS, Math.max(5000, deadlineMs - Date.now() - 4000)),
            `group_${group.index}`,
          ),
        ),
      );

      let rateLimited = false;
      outcomes.forEach((outcome, i) => {
        const group = wave[i];
        if (outcome.status === 'fulfilled') {
          const result = outcome.value;
          state.results = [...state.results.filter((r) => r.group_index !== group.index), result];
          state.next_attempt_at = 0;
          console.log(`[Analysis] Group ${group.index + 1}/${groups.length} done (${result.risks.length} risks, ${result.clauses.length} clauses, ${result.key_dates.length} dates)`);
          return;
        }
        const err: any = outcome.reason;
        const attempts = (state.attempts[String(group.index)] || 0) + 1;
        state.attempts[String(group.index)] = attempts;
        console.error(`[Analysis] Group ${group.index} attempt ${attempts} failed: ${err?.message || err}`);
        if (isRateLimit(err)) rateLimited = true;
        if (attempts >= MAX_GROUP_ATTEMPTS) {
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

      state.lock_until = Date.now() + 55000;
      await saveProgress();

      if (rateLimited && finished().size < groups.length) {
        // Provider minute-window: back off once, chain with delay,
        // do not burn the slice retrying into the same window.
        const wait = Math.max(15000, retryDelayMs(new Error('429 rate limit'), 0));
        state.next_attempt_at = Date.now() + wait;
        state.lock_until = 0;
        await saveProgress();
        await chainNextSlice(documentId, origin, Math.min(wait, 45000));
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
        await chainNextSlice(documentId, origin);
        return { status: 'processing', complete: false, progress: progressOf(state, chunks.length) };
      }
      state.reduce_attempts += 1;
      const merged = mergeAll(state, chunks);
      const points = collectSummaryPoints(state.results);
      let summary = merged.summary;
      let comparisons: any[] = [];
      let risks = merged.risks;
      const failedSteps: string[] = [];
      state.last_call_at = Date.now();

      // Reduce calls in parallel (was 3 sequential + pacing gap).
      // Each has a deterministic fallback, so one failure never
      // requeues the whole reduce phase.
      const [summaryRes, comparisonsRes, negotiationRes] = await Promise.allSettled([
        withTimeout(
          () => reduceSummary(points, risks.map((r: any) => r.title)),
          Math.min(20000, Math.max(5000, deadlineMs - Date.now() - 4000)),
          'reduce_summary',
        ),
        compareClausesWithChecklist(supabase, merged.clauses),
        risks.length > 0
          ? generateNegotiationLanguage(risks, chunks)
          : Promise.resolve(risks),
      ]);
      if (summaryRes.status === 'fulfilled') summary = summaryRes.value;
      else { console.error('[Analysis] Reduce summary failed, assembled summary used:', summaryRes.reason?.message); failedSteps.push('reduce_summary'); }
      if (comparisonsRes.status === 'fulfilled') comparisons = comparisonsRes.value;
      else { console.error('[Analysis] Checklist comparison failed:', comparisonsRes.reason?.message); failedSteps.push('comparisons'); }
      if (negotiationRes.status === 'fulfilled') risks = stripConfidence(negotiationRes.value as any);
      else { console.error('[Analysis] Negotiation language failed:', negotiationRes.reason?.message); failedSteps.push('negotiation'); }

      state.phase = 'complete';
      state.lock_until = 0;
      state.next_attempt_at = 0;
      const { score, risk_level } = calculateRiskScore(risks as any);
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
            has_negotiation_language: risks.some((r: any) => r.negotiation),
          },
        })
        .eq('id', saved.id);

      const { error: statusErr } = await (supabase.from('documents') as any)
        .update({ status: 'analyzed', error_message: null })
        .eq('id', documentId);
      if (statusErr) throw new Error(`Failed to mark document analyzed: ${statusErr.message}`);
      console.log(`[Analysis] Complete for ${documentId}: ${groups.length} groups, ${risks.length} risks, ${merged.clauses.length} clauses, ${merged.key_dates.length} key dates, failed groups ${state.failed_groups.length}`);
      return { status: 'analyzed', complete: true, analysis: saved };
    }

    // More groups remain: chain the next background slice.
    state.lock_until = 0;
    await saveProgress();
    await chainNextSlice(documentId, origin);
    return { status: 'processing', complete: false, progress: progressOf(state, chunks.length) };
  } catch (error: any) {
    if (String(error?.message || error) === 'ANALYSIS_SUPERSEDED') {
      console.log('[Analysis] Slice superseded by a newer run; stopping quietly.');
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
      await chainNextSlice(documentId, origin);
    } catch (saveErr) {
      console.error('[Analysis] Could not persist slice error state:', saveErr);
      await markError(supabase, documentId, 'Analysis failed. Your document is saved and Ask still works; please retry analysis.');
    }
    return { status: 'processing', complete: false, progress: progressOf(state, chunks.length) };
  }
}

function progressOf(state: AnalysisState, chunksTotal: number) {
  const finishedResults = state.results.filter((r) => !r.provisional);
  const chunksReviewed = new Set(finishedResults.flatMap((r) => r.chunk_ids)).size;
  return {
    phase: state.phase,
    groups_done: finishedResults.length,
    groups_total: state.groups_total,
    // Instant extractive preview covers every group from second one.
    preview_ready: state.results.length >= state.groups_total && state.groups_total > 0,
    chunks_reviewed: chunksReviewed,
    chunks_total: chunksTotal,
    percent: state.groups_total
      ? Math.min(100, Math.round((finishedResults.length / state.groups_total) * 100))
      : 0,
    updated_at: state.updated_at,
  };
}

function mergeAll(state: AnalysisState, chunks: any[]) {
  const risks = stripConfidence(mergeRisks(state.results));
  const clauses = stripConfidence(mergeClauses(state.results, chunks));
  const key_dates = validateCitedKeyDates(
    state.results.flatMap((r) => r.key_dates || []),
    chunks,
  );
  const points = collectSummaryPoints(state.results);
  const summary = assembleSummary({ points, risks, clauses, chunks });
  const { score, risk_level } = calculateRiskScore(risks as any);
  return { risks, clauses, key_dates, summary, score, risk_level, comparisons: [] as any[] };
}

function isRateLimit(err: any): boolean {
  return /429|rate limit|try again in/i.test(String(err?.message || err || ''));
}

async function markError(supabase: any, documentId: string, message: string) {
  await (supabase.from('documents') as any)
    .update({ status: 'error', error_message: message })
    .eq('id', documentId);
}

/**
 * Checklist comparison over the merged clause analyses — which now
 * cover every titled section — instead of a sampled chunk subset.
 * Only comparisons citing a supplied checklist item survive.
 */
async function compareClausesWithChecklist(supabase: any, clauses: any[]): Promise<any[]> {
  const { data: bpsData } = await (supabase.from('knowledge_base') as any)
    .select('title, content, metadata')
    .eq('category', 'best_practice')
    .limit(5);
  const bps = (bpsData as any[]) || [];
  if (bps.length === 0 || clauses.length === 0) return [];

  const clauseDigest = clauses
    .map((c) => `${c.clause_title}: ${String(c.plain_english || '').slice(0, 220)}`)
    .join('\n')
    .slice(0, 6000);
  const prompt = `Compare this contract only to the supplied internal checklist items, using the clause-by-clause digest below (it covers every titled section). Do not claim they are industry standards or market practice. Mark a checklist topic "missing" only if no clause in the digest addresses it.

For each comparison, provide:
1. topic: The subject of comparison
2. contract_stance: What the contract actually says
3. best_practice: The supplied checklist wording, without adding external standards
4. alignment: "aligned", "deviant", or "missing"
5. source_title: Exact title of the supplied checklist item
6. deviation_severity: "minor", "moderate", or "severe"

Respond as JSON array using exact lowercase keys. Do not output markdown code blocks.

CHECKLIST:
${bps.map((bp: any) => `${bp.title}: ${bp.content}`).join('\n')}

CLAUSE DIGEST:
${clauseDigest}
`;
  let text: string;
  try {
    text = await generateGeminiText(prompt, { json: true, maxOutputTokens: 700 });
  } catch {
    ({ text } = await generateText({ model: models.fast, prompt, maxTokens: 700 }));
  }
  const comparisons = parseLlmJson<any[]>(text);
  if (!Array.isArray(comparisons)) return [];
  const sourceTitles = new Set(bps.map((bp: any) => String(bp.title || '').trim().toLowerCase()));
  return comparisons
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
      return comp;
    });
}
