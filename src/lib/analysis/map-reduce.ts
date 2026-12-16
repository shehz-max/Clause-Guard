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
export const MAP_GROUP_MAX_CHARS = 18000;
export const MAP_GROUP_MAX_UNITS = 12;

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

/** Dedupe risks across groups; keep the most severe wording. */
export function mergeRisks(results: MapResult[]): any[] {
  const byKey = new Map<string, any>();
  for (const result of results) {
    for (const risk of result.risks || []) {
      if (!risk || typeof risk !== 'object') continue;
      const title = String(risk.title || '').trim();
      if (!title) continue;
      const severity = ['low', 'medium', 'high'].includes(risk.severity) ? risk.severity : 'medium';
      const key = `${norm(risk.risk_type || '')}|${norm(title)}`;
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
  return [...byKey.values()].sort(
    (a, b) => (SEVERITY_RANK[b.severity] || 0) - (SEVERITY_RANK[a.severity] || 0),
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
 * One clause entry per titled chunk, in document order. Entries the
 * model returned are matched to real chunk titles; a titled chunk
 * the model skipped (or whose group failed) gets an extractive
 * entry quoting its own opening text — present and honest, never
 * silently missing.
 */
export function mergeClauses(results: MapResult[], chunks: AnalysisChunk[]): any[] {
  const byTitle = new Map<string, any>();
  for (const result of results) {
    for (const clause of result.clauses || []) {
      if (!clause || typeof clause !== 'object') continue;
      const title = String(clause.clause_title || '').trim();
      if (!title || !String(clause.plain_english || '').trim()) continue;
      const existing = byTitle.get(norm(title));
      if (!existing || String(clause.plain_english).length > String(existing.plain_english || '').length) {
        byTitle.set(norm(title), { ...clause, clause_title: title });
      }
    }
  }

  const merged: any[] = [];
  const seenTitles = new Set<string>();
  for (const chunk of chunks) {
    const title = String(chunk.clause_title || '').trim();
    if (!title || seenTitles.has(norm(title))) continue;
    seenTitles.add(norm(title));
    const found = byTitle.get(norm(title));
    if (found) {
      merged.push(found);
    } else {
      merged.push({
        clause_title: title,
        plain_english: firstSentences(String(chunk.content || '')),
        is_standard: false,
        legal_summary: 'Extractive entry from the clause text; detailed analysis of this section did not complete.',
        key_terms: [],
        extractive_fallback: true,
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
}): string {
  const { points, risks, clauses, chunks } = input;
  const high = risks.filter((r) => r.severity === 'high').length;
  const cleanPoints = points.filter((pt) => !/^Section "/.test(pt));
  const lead = (cleanPoints.length ? cleanPoints : []).slice(0, 4).join(' ');
  const structure = `The review covered all ${chunks.length} indexed section${chunks.length === 1 ? '' : 's'}${clauses.length ? `, including ${clauses.slice(0, 4).map((c) => c.clause_title).join(', ')}` : ''}.`;
  const riskLine = risks.length
    ? `It flagged ${risks.length} risk${risks.length === 1 ? '' : 's'}${high ? `, ${high} of them high severity` : ''}, led by ${risks[0].title}.`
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
}

export function computeFullCoverage(input: {
  chunks: AnalysisChunk[];
  groupsTotal: number;
  completedChunkIds: Set<string> | string[];
  failedGroups: number;
}): FullCoverage {
  const total = input.chunks.length;
  const titled = input.chunks.filter((c) => c.clause_title).length;
  const reviewed = new Set(input.completedChunkIds).size;
  const complete = reviewed >= total && input.failedGroups === 0;
  const note = complete
    ? `Reviewed all ${total} section${total === 1 ? '' : 's'} of this contract, section by section.`
    : `Reviewed ${reviewed} of ${total} sections. ${input.failedGroups} section group${input.failedGroups === 1 ? '' : 's'} could not be analyzed after retries; use Retry analysis or Ask to check those clauses.`;
  return {
    total_chunks: total,
    titled_chunks: titled,
    chunks_reviewed: reviewed,
    groups_total: input.groupsTotal,
    groups_completed: input.groupsTotal - input.failedGroups,
    groups_failed: input.failedGroups,
    coverage_complete: complete,
    coverage_note: note,
  };
}
