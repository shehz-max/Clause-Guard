/**
 * Full-coverage analysis: map-reduce over EVERY chunk.
 *
 * The previous pipeline sampled a bounded subset (8 risk chunks,
 * 6 clause chunks, first 7k summary chars) inside one 60s function
 * window, so long contracts got a "partial review" — and when the
 * provider rate-limited those few large calls, the saved result was
 * 0 risks, no clauses and a placeholder summary.
 *
 * Now the contract is partitioned into groups that together cover
 * every chunk (and every character: an oversized chunk is split
 * into text slices, never truncated). One map call per group
 * extracts summary points, risks, clause analyses and key dates.
 * Groups are processed in resumable background slices (see
 * pipeline.ts); this module is the pure grouping/merge logic so it
 * can be unit-tested without a provider or database.
 */

export interface AnalysisChunk {
  id: string;
  content?: string | null;
  clause_title?: string | null;
  page_number?: number | null;
  chunk_index?: number | null;
}

export interface MapUnit {
  chunkId: string;
  clauseTitle: string | null;
  pageNumber: number | null;
  /** Exact slice of the chunk text this unit carries. */
  text: string;
  /** 1-based part number when a chunk had to be split. */
  part: number;
  parts: number;
}

export interface MapGroup {
  index: number;
  units: MapUnit[];
  /** Distinct chunk ids covered by this group. */
  chunkIds: string[];
  chars: number;
}

export interface MapResult {
  group_index: number;
  chunk_ids: string[];
  /** Provider that produced this result (clears its daily-dead mark). */
  provider?: 'gemini' | 'groq';
  /** Instant extractive placeholder; replaced by the LLM result. */
  provisional?: boolean;
  summary_points: string[];
  risks: any[];
  clauses: any[];
  key_dates: any[];
}

// Speed: ~18k chars (~4.5k tokens) per group. The old 6.5k groups
// turned a 14-page contract into 11 sequential LLM calls; at 18k it
// is 3 calls, run in parallel (pipeline.ts). Coverage is unchanged:
// every chunk is still partitioned exactly once.
export const MAP_GROUP_MAX_CHARS = 12000;
export const MAP_GROUP_MAX_UNITS = 8;

/**
 * Provider routing sized to TPM (brutal-test fix, resized in the
 * 4-groups-fail fix): one 12k-char group alone busts Groq's stated
 * 6,000 TPM, so any group routed to (or falling back to) Groq is
 * split into subgroups. The old 6,000-char subgroup still failed:
 * prompt template (~2,400 chars) + evidence headings made the real
 * prompt ~8,600 chars (~2,150 tokens) plus the 1,600 output cap
 * reserved ~3,750 tokens in the 5,500-token bucket, so the SECOND
 * subgroup of every group always hit the synthetic bucket 429 and
 * the first subgroup's result was discarded with it — the same
 * groups failed on every retry.
 *
 * Bundle fix (16 Dec 2026): that math treated the 1,200 cap as
 * usable JSON, but gpt-oss-20b is a reasoning model — at default
 * effort it burned ~2,046 reasoning tokens and truncated with
 * empty content on EVERY subgroup. With reasoning_effort 'low'
 * (groq.ts) a production subgroup measured 5 reasoning + ~1,230
 * content tokens, finishReason stop, 3/3 runs. The cap is now
 * 2,400 (measured completion ~51% of cap, headroom for denser
 * subgroups) while the bucket reserves EXPECTED output (1,500),
 * not the cap: at 2,400 subgroup chars a call reserves
 * (2,400+2,600)/4 + 1,500 = 2,750 tokens, so a PAIR still fits
 * one 5,500 TPM bucket window. Remaining subgroups resume from
 * persisted parts (collectSubgroupParts below).
 */
export const GROQ_GROUP_MAX_CHARS = 2400;
/** Prompt template + evidence-block overhead around subgroup text. */
export const GROQ_PROMPT_OVERHEAD_CHARS = 2600;
/** Hard output cap per Groq call: reasoning + JSON must fit. */
export const GROQ_MAX_OUTPUT_TOKENS = 2400;
/** Expected completion tokens reserved against the TPM bucket. */
export const GROQ_EXPECTED_OUTPUT_TOKENS = 1500;
/** In-process Groq bucket size (groq.ts: 6,000 TPM stated - 500). */
export const GROQ_TPM_BUCKET_TOKENS = 5500;

/** Reserved tokens for one Groq subgroup call (chars/4 + expected
 *  output, the same estimate groq.ts estimateTokens reserves). */
export function groqSubgroupReservedTokens(subgroupChars: number = GROQ_GROUP_MAX_CHARS): number {
  return Math.ceil((subgroupChars + GROQ_PROMPT_OVERHEAD_CHARS) / 4) + GROQ_EXPECTED_OUTPUT_TOKENS;
}

/**
 * Run subgroup calls in order, resuming from already-completed
 * parts and reporting each new part as it lands. On failure the
 * completed parts are attached to the thrown error as
 * `partialParts` (index -> result) plus `partialTotal` /
 * `partialSubgroupChars`, so the pipeline can persist them and the
 * next slice resumes the remaining subgroups instead of discarding
 * finished work — the discard was half of the 4-groups loop.
 * Resume parts are only honoured when the subgroup layout still
 * matches exactly (same total and same per-subgroup chars).
 */
export async function collectSubgroupParts<T>(
  subgroupChars: number[],
  resumeParts: Record<string, T> | undefined,
  resumeSubgroupChars: number[] | undefined,
  runOne: (index: number) => Promise<T>,
  onPart?: (index: number, result: T) => void,
): Promise<T[]> {
  const layoutMatches =
    Array.isArray(resumeSubgroupChars) &&
    resumeSubgroupChars.length === subgroupChars.length &&
    resumeSubgroupChars.every((chars, i) => chars === subgroupChars[i]);
  const parts: Record<string, T> = {};
  if (layoutMatches && resumeParts) {
    for (const [index, result] of Object.entries(resumeParts)) {
      const i = Number(index);
      if (Number.isInteger(i) && i >= 0 && i < subgroupChars.length && result) parts[index] = result;
    }
  }
  try {
    for (let i = 0; i < subgroupChars.length; i++) {
      if (parts[String(i)]) continue;
      const result = await runOne(i);
      parts[String(i)] = result;
      onPart?.(i, result);
    }
  } catch (err: any) {
    if (err && typeof err === 'object') {
      err.partialParts = { ...parts };
      err.partialTotal = subgroupChars.length;
      err.partialSubgroupChars = [...subgroupChars];
    }
    throw err;
  }
  return subgroupChars.map((_, i) => parts[String(i)]);
}

/** Split a group into provider-sized sub-groups, preserving every
 *  character and chunk id (oversized units are text-sliced). */
export function splitGroup(group: MapGroup, maxChars: number): MapGroup[] {
  if (group.chars <= maxChars) return [group];
  const units: MapUnit[] = [];
  for (const unit of group.units) {
    if (unit.text.length <= maxChars) { units.push(unit); continue; }
    const parts = Math.ceil(unit.text.length / maxChars);
    for (let i = 0; i < parts; i++) {
      units.push({ ...unit, text: unit.text.slice(i * maxChars, (i + 1) * maxChars), part: i + 1, parts });
    }
  }
  const out: MapGroup[] = [];
  let current: MapUnit[] = [];
  let chars = 0;
  const flush = () => {
    if (!current.length) return;
    out.push({ index: group.index, units: current, chunkIds: [...new Set(current.map((u) => u.chunkId))], chars });
    current = []; chars = 0;
  };
  for (const unit of units) {
    if (current.length && chars + unit.text.length > maxChars) flush();
    current.push(unit); chars += unit.text.length;
  }
  flush();
  return out;
}

/**
 * Partition all chunks into groups. Every chunk appears, in order,
 * and the union of unit texts is the full chunk text — coverage is
 * structural, not sampled.
 */
export function groupChunks(
  chunks: AnalysisChunk[],
  maxChars: number = MAP_GROUP_MAX_CHARS,
  maxUnits: number = MAP_GROUP_MAX_UNITS,
): MapGroup[] {
  const units: MapUnit[] = [];
  for (const chunk of chunks) {
    const text = String(chunk.content || '');
    if (!text.trim()) continue;
    if (text.length <= maxChars) {
      units.push({
        chunkId: chunk.id,
        clauseTitle: chunk.clause_title ?? null,
        pageNumber: chunk.page_number ?? null,
        text,
        part: 1,
        parts: 1,
      });
    } else {
      const parts = Math.ceil(text.length / maxChars);
      for (let p = 0; p < parts; p++) {
        units.push({
          chunkId: chunk.id,
          clauseTitle: chunk.clause_title ?? null,
          pageNumber: chunk.page_number ?? null,
          text: text.slice(p * maxChars, (p + 1) * maxChars),
          part: p + 1,
          parts,
        });
      }
    }
  }

  const groups: MapGroup[] = [];
  let current: MapUnit[] = [];
  let chars = 0;
  const flush = () => {
    if (!current.length) return;
    groups.push({
      index: groups.length,
      units: current,
      chunkIds: [...new Set(current.map((u) => u.chunkId))],
      chars,
    });
    current = [];
    chars = 0;
  };
  for (const unit of units) {
    if (current.length && (chars + unit.text.length > maxChars || current.length >= maxUnits)) {
      flush();
    }
    current.push(unit);
    chars += unit.text.length;
  }
  flush();
  return groups;
}

const norm = (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').trim().toLowerCase();

const SEVERITY_RANK: Record<string, number> = { high: 3, medium: 2, low: 1 };

/**
 * Dedupe risks across groups by EVIDENCE identity, not title.
 * Title dedupe destroyed findings: 100 same-title risks in
 * different clauses collapsed to 1. Same evidence sentence cited
 * twice (split halves, retries) is one risk; same title on
 * different evidence is different risks. Legacy risks without
 * evidence identity fall back to type+title+clause.
 */
export function riskIdentityKey(risk: any): string {
  if (risk?.evidence_id && risk?.chunk_id) return `ev|${risk.chunk_id}|${risk.evidence_id}`;
  if (risk?.chunk_id && risk?.source_quote) return `quote|${risk.chunk_id}|${norm(risk.source_quote)}`;
  if (risk?.source_quote) return `quote|${norm(risk.clause_title || '')}|${norm(risk.source_quote)}`;
  return `title|${norm(risk?.risk_type || '')}|${norm(risk?.title || '')}|${norm(risk?.clause_title || '')}`;
}

export function mergeRisks(results: MapResult[]): any[] {
  const byKey = new Map<string, any>();
  for (const result of results) {
    for (const risk of result.risks || []) {
      if (!risk || typeof risk !== 'object') continue;
      const title = String(risk.title || '').trim();
      if (!title) continue;
      const severity = ['low', 'medium', 'high'].includes(risk.severity) ? risk.severity : 'medium';
      const key = riskIdentityKey(risk);
      const existing = byKey.get(key);
      const candidate = { ...risk, title, severity };
      if (
        !existing ||
        (SEVERITY_RANK[severity] || 0) > (SEVERITY_RANK[existing.severity] || 0) ||
        String(candidate.description || '').length > String(existing.description || '').length
      ) {
        byKey.set(key, candidate);
      }
    }
  }

  // Second pass: consolidate generic duplicates. Evidence-identity
  // dedupe alone left the live hard test with 7 identical "Broad
  // indemnity" cards and 6 identical non-compete cards: extractive
  // patterns (and sometimes the model) repeat the same title,
  // description and recommendation for every matching sentence.
  // Those are one issue found in several places, so collapse them
  // and keep every occurrence for audit. Risks with clause-specific
  // descriptions differ in the key and stay separate findings.
  const consolidated = new Map<string, any>();
  for (const risk of byKey.values()) {
    const description = String(risk.description || '').replace(/\s+Found in \d+ places?:.*$/i, '').trim();
    const genericKey = [
      norm(risk.risk_type || ''),
      norm(risk.title),
      norm(description),
      norm(risk.recommendation || ''),
    ].join('|');
    const occurrences = Array.isArray(risk.occurrences) && risk.occurrences.length
      ? risk.occurrences
      : [{
          clause_title: risk.clause_title || null,
          page_number: risk.page_number ?? null,
          chunk_id: risk.chunk_id || null,
          evidence_id: risk.evidence_id || null,
          source_quote: risk.source_quote || null,
        }];
    const existing = consolidated.get(genericKey);
    if (!existing) {
      consolidated.set(genericKey, {
        ...risk,
        description,
        occurrences,
        occurrence_count: occurrences.length,
      });
      continue;
    }
    const mergedOccurrences = [...existing.occurrences];
    for (const occurrence of occurrences) {
      const key = `${occurrence.chunk_id || ''}|${occurrence.evidence_id || ''}|${norm(occurrence.source_quote || '')}`;
      if (!mergedOccurrences.some((item: any) => `${item.chunk_id || ''}|${item.evidence_id || ''}|${norm(item.source_quote || '')}` === key)) {
        mergedOccurrences.push(occurrence);
      }
    }
    const keepNew = (SEVERITY_RANK[risk.severity] || 0) > (SEVERITY_RANK[existing.severity] || 0);
    consolidated.set(genericKey, {
      ...(keepNew ? risk : existing),
      description,
      severity: keepNew ? risk.severity : existing.severity,
      verified: existing.verified === true && risk.verified === true,
      verification_status: existing.verified === true && risk.verified === true ? 'verified' : 'unverified',
      extractive_fallback: Boolean(existing.extractive_fallback || risk.extractive_fallback),
      occurrences: mergedOccurrences,
      occurrence_count: mergedOccurrences.length,
    });
  }

  return [...consolidated.values()]
    .map((risk) => {
      if (!risk.occurrence_count || risk.occurrence_count < 2) return risk;
      const titles = [...new Set(risk.occurrences.map((item: any) => item.clause_title).filter(Boolean))];
      const where = titles.length ? `: ${titles.slice(0, 4).join(', ')}${titles.length > 4 ? ` and ${titles.length - 4} more` : ''}` : '';
      return {
        ...risk,
        description: `${risk.description} Found in ${risk.occurrence_count} places${where}.`.trim(),
      };
    })
    .sort(
      (a, b) => (SEVERITY_RANK[b.severity] || 0) - (SEVERITY_RANK[a.severity] || 0)
        || (b.occurrence_count || 1) - (a.occurrence_count || 1),
    );
}

function firstSentences(text: string, maxChars = 320): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxChars) return clean;
  const cut = clean.slice(0, maxChars);
  const lastStop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('; '));
  return (lastStop > 80 ? cut.slice(0, lastStop + 1) : cut).trim();
}

/**
 * One clause entry per titled chunk, in document order — including
 * duplicate titles (main-body "21. General" and a schedule
 * "21. General" are two clauses; title-keyed merge collapsed them
 * to one). Model entries are matched to chunk occurrences in order
 * (or by chunk_id when present); a titled chunk the model skipped
 * gets an extractive entry quoting its own opening text.
 */
export function mergeClauses(results: MapResult[], chunks: AnalysisChunk[]): any[] {
  const queues = new Map<string, any[]>();
  const byChunkId = new Map<string, any>();
  for (const result of results) {
    for (const clause of result.clauses || []) {
      if (!clause || typeof clause !== 'object') continue;
      const title = String(clause.clause_title || '').trim();
      if (!title || !String(clause.plain_english || '').trim()) continue;
      const entry = { ...clause, clause_title: title };
      if (clause.chunk_id) byChunkId.set(String(clause.chunk_id), entry);
      const queue = queues.get(norm(title)) || [];
      queue.push(entry);
      queues.set(norm(title), queue);
    }
  }

  const merged: any[] = [];
  for (const chunk of chunks) {
    const title = String(chunk.clause_title || '').trim();
    if (!title) continue;
    const queue = queues.get(norm(title)) || [];
    const found = byChunkId.get(chunk.id) || queue.shift();
    if (found) {
      merged.push({ ...found, clause_title: title, chunk_id: chunk.id });
    } else {
      merged.push({
        clause_title: title,
        chunk_id: chunk.id,
        plain_english: firstSentences(String(chunk.content || '')),
        is_standard: false,
        legal_summary: 'Extractive entry from the clause text; detailed analysis of this section did not complete.',
        key_terms: [],
        extractive_fallback: true,
        verified: false,
        verification_status: 'unverified',
      });
    }
  }
  // Model entries whose title matches no chunk are dropped: a clause
  // that is not in the document must not be presented as reviewed.
  return merged;
}

export function collectSummaryPoints(results: MapResult[]): string[] {
  const seen = new Set<string>();
  const points: string[] = [];
  for (const result of [...results].sort((a, b) => a.group_index - b.group_index)) {
    for (const point of result.summary_points || []) {
      const text = String(point || '').trim();
      if (!text || seen.has(norm(text))) continue;
      seen.add(norm(text));
      points.push(text);
    }
  }
  return points;
}

/**
 * Deterministic summary from the map points. Used when the reduce
 * call fails, so a contract that was fully read never shows a
 * "summary could not be generated" placeholder.
 */
export function assembleSummary(input: {
  points: string[];
  risks: any[];
  clauses: any[];
  chunks: AnalysisChunk[];
  filename?: string | null;
  /** Groups that failed/provisional: summary must not overclaim. */
  degraded?: boolean;
  failedGroups?: number;
  /** Measured evidence coverage percent (evidence.ts). */
  coveragePercent?: number;
}): string {
  const { points, risks, clauses, chunks } = input;
  const high = risks.filter((r) => r.severity === 'high').length;
  const cleanPoints = points.filter((pt) => !/^Section "/.test(pt));
  const lead = (cleanPoints.length ? cleanPoints : []).slice(0, 4).join(' ');
  const degraded = input.degraded || (input.failedGroups ?? 0) > 0
    || (input.coveragePercent !== undefined && input.coveragePercent < 99);
  const coverageText = input.coveragePercent !== undefined
    ? ` Evidence coverage was ${input.coveragePercent}% of the contract text.`
    : '';
  const structure = degraded
    ? `The review covered ${chunks.length} indexed section${chunks.length === 1 ? '' : 's'}${clauses.length ? `, including ${clauses.slice(0, 4).map((c) => c.clause_title).join(', ')}` : ''}, but ${input.failedGroups ? `${input.failedGroups} section group${input.failedGroups === 1 ? '' : 's'} could not be fully analyzed` : 'part of the analysis is degraded'}, so this summary is incomplete.${coverageText}`
    : `The review covered all ${chunks.length} indexed section${chunks.length === 1 ? '' : 's'}${clauses.length ? `, including ${clauses.slice(0, 4).map((c) => c.clause_title).join(', ')}` : ''}.${coverageText}`;
  const riskLine = risks.length
    ? `It flagged ${risks.length} risk${risks.length === 1 ? '' : 's'}${high ? `, ${high} of them high severity` : ''}, led by ${risks[0].title}.`
    : degraded
      ? 'No material risks were flagged in the sections that completed analysis; unreviewed sections may still contain risks.'
      : 'No material risks were flagged in any section.';
  return [lead, structure, riskLine].filter(Boolean).join(' ').trim();
}

export interface FullCoverage {
  total_chunks: number;
  titled_chunks: number;
  chunks_reviewed: number;
  groups_total: number;
  groups_completed: number;
  groups_failed: number;
  coverage_complete: boolean;
  coverage_note: string;
  /** Measured evidence coverage (full sentences/tables shown to the
   *  model vs source chars), when the caller computed it. */
  evidence_coverage_percent?: number;
  evidence_chars?: number;
  source_chars?: number;
}

export function computeFullCoverage(input: {
  chunks: AnalysisChunk[];
  groupsTotal: number;
  completedChunkIds: Set<string> | string[];
  failedGroups: number;
  evidenceCoveragePercent?: number;
  evidenceChars?: number;
  sourceChars?: number;
}): FullCoverage {
  const total = input.chunks.length;
  const titled = input.chunks.filter((c) => c.clause_title).length;
  const reviewed = new Set(input.completedChunkIds).size;
  const percent = input.evidenceCoveragePercent;
  const complete = reviewed >= total && input.failedGroups === 0
    && (percent === undefined || percent >= 99);
  const percentText = percent !== undefined ? ` Evidence coverage: ${percent}% of contract text.` : '';
  const note = complete
    ? `Reviewed all ${total} section${total === 1 ? '' : 's'} of this contract, section by section.${percentText}`
    : `Reviewed ${reviewed} of ${total} sections. ${input.failedGroups} section group${input.failedGroups === 1 ? '' : 's'} could not be analyzed after retries; use Retry analysis or Ask to check those clauses.${percentText}`;
  return {
    total_chunks: total,
    titled_chunks: titled,
    chunks_reviewed: reviewed,
    groups_total: input.groupsTotal,
    groups_completed: input.groupsTotal - input.failedGroups,
    groups_failed: input.failedGroups,
    coverage_complete: complete,
    coverage_note: note,
    ...(percent !== undefined
      ? { evidence_coverage_percent: percent, evidence_chars: input.evidenceChars, source_chars: input.sourceChars }
      : {}),
  };
}

/** Reduce batching: summary points batched to <=6k chars per call
 *  (one unbounded prompt used to truncate at the provider). */
export const REDUCE_BATCH_MAX_CHARS = 6000;

export function batchReducePoints(points: string[], maxChars = REDUCE_BATCH_MAX_CHARS): string[][] {
  const batches: string[][] = [];
  let current: string[] = [];
  let chars = 0;
  for (const point of points) {
    const text = String(point || '').trim();
    if (!text) continue;
    if (current.length && chars + text.length > maxChars) {
      batches.push(current);
      current = [];
      chars = 0;
    }
    current.push(text.slice(0, maxChars));
    chars += Math.min(text.length, maxChars);
  }
  if (current.length) batches.push(current);
  return batches;
}

/** Checklist digest batching: late clauses must not be truncated
 *  out of the digest before a "missing" verdict is made. */
export const CHECKLIST_DIGEST_BATCH_CHARS = 6000;

export function batchClauseDigest(clauses: any[], maxChars = CHECKLIST_DIGEST_BATCH_CHARS): string[] {
  const batches: string[] = [];
  let current = '';
  for (const clause of clauses) {
    const line = `${clause.clause_title}: ${String(clause.plain_english || '').slice(0, 400)}`;
    if (current && current.length + line.length + 1 > maxChars) {
      batches.push(current);
      current = '';
    }
    current = current ? `${current}\n${line}` : line;
  }
  if (current) batches.push(current);
  return batches;
}

const ALIGNMENT_RANK: Record<string, number> = { aligned: 3, deviant: 2, missing: 1 };

/** A checklist topic is missing only if every digest batch says so. */
export function mergeChecklistComparisons(batches: any[][]): any[] {
  const byTopic = new Map<string, any>();
  for (const comparisons of batches) {
    for (const comp of comparisons) {
      const key = `${String(comp.source_title || '').toLowerCase()}|${String(comp.topic || '').toLowerCase()}`;
      const existing = byTopic.get(key);
      if (!existing || (ALIGNMENT_RANK[comp.alignment] || 0) > (ALIGNMENT_RANK[existing.alignment] || 0)) {
        byTopic.set(key, comp);
      }
    }
  }
  return [...byTopic.values()];
}

/** Full negotiation original_text must appear in the contract
 *  (ellipsis parts each verified), not just a 160-char prefix. */
export function originalTextVerified(original: string, chunks: any[]): boolean {
  const text = norm(original);
  if (text.length < 20) return false;
  const corpus = chunks.map((c: any) => norm(c.content || '')).join('\n');
  const parts = text.split(/\.\.\.|…/).map((part) => part.trim()).filter((part) => part.length >= 20);
  if (parts.length === 0) return corpus.includes(text);
  return parts.every((part) => corpus.includes(part));
}
