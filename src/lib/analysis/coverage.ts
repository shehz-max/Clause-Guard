/**
 * Analysis coverage honesty (P0 audit fix).
 *
 * Each analysis step reads only a bounded head of the contract. Those
 * bounds live here, are imported by the analyzers themselves (so the
 * recorded coverage can never drift from what was actually read), and
 * are recorded in analyses.metadata so the UI can label partial
 * coverage instead of implying a full-contract review.
 */
// Prompt budgets are sized for the provider's per-minute token limit:
// the previous head-only limits (20k summary + four parallel 11-18k
// prompts) burst past it on a 14-page contract and every step 429'd,
// so the whole analysis failed. Steps now run sequentially with these
// smaller budgets, and chunk selection spans the whole document
// instead of only its head (termination/liability sit late).
export const ANALYSIS_LIMITS = {
  /** summarizer: characters of raw text read */
  summaryChars: 9000,
  /** risk-detector: keyword-selected chunks read */
  riskChunks: 10,
  /** clause-analyzer: evenly spaced titled chunks read */
  clauseChunks: 8,
  /** comparator: evenly spaced chunks read */
  comparisonChunks: 6,
  /** negotiation-generator: chunks read as context */
  negotiationChunks: 6,
  /** deadline-extractor: characters of date-bearing sentences read */
  deadlineChars: 9000,
} as const;

/** Pick up to n items spread across the whole list, order preserved. */
export function selectEvenly<T>(items: T[], n: number): T[] {
  if (items.length <= n) return items;
  const picked: T[] = [];
  const seen = new Set<number>();
  for (let i = 0; i < n; i++) {
    const idx = Math.round((i * (items.length - 1)) / (n - 1));
    if (!seen.has(idx)) { seen.add(idx); picked.push(items[idx]); }
  }
  return picked;
}

const RISK_TERMS = ['liabilit', 'indemnif', 'terminat', 'renew', 'confidential', 'intellectual property', 'payment', 'charges', 'warrant', 'insurance', 'audit', 'assign', 'subcontract', 'data protection', 'force majeure', 'notice', 'penalt', 'damages', 'exclusiv', 'non-solicit', 'governing'];

/** Rank chunks by risk-term density so late clauses (termination,
 *  liability) are reviewed, not just the document head. */
export function selectRiskChunks<T extends { content?: string; clause_title?: string | null }>(chunks: T[], n: number): T[] {
  if (chunks.length <= n) return chunks;
  const scored = chunks.map((chunk, index) => {
    const hay = `${chunk.clause_title || ''} ${chunk.content || ''}`.toLowerCase();
    const score = RISK_TERMS.reduce((sum, term) => sum + (hay.split(term).length - 1), 0);
    return { chunk, index, score };
  });
  return scored.sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, n).sort((a, b) => a.index - b.index).map((x) => x.chunk);
}

export interface AnalysisCoverage {
  total_chunks: number;
  titled_chunks: number;
  summary_chars_reviewed: number;
  summary_chars_total: number;
  risk_chunks_reviewed: number;
  clause_chunks_reviewed: number;
  comparison_chunks_reviewed: number;
  deadline_chars_reviewed: number;
  deadline_chars_total: number;
  /** True only when every step saw the whole contract. */
  coverage_complete: boolean;
  /** Plain-English label for the UI. */
  coverage_note: string;
}

export function computeAnalysisCoverage(input: {
  totalChunks: number;
  titledChunks: number;
  rawTextLength: number;
  joinedChunkChars: number;
}): AnalysisCoverage {
  const { totalChunks, titledChunks, rawTextLength, joinedChunkChars } = input;

  const summaryReviewed = Math.min(ANALYSIS_LIMITS.summaryChars, rawTextLength);
  const riskReviewed = Math.min(ANALYSIS_LIMITS.riskChunks, totalChunks);
  const clauseReviewed = Math.min(ANALYSIS_LIMITS.clauseChunks, titledChunks);
  const comparisonReviewed = Math.min(ANALYSIS_LIMITS.comparisonChunks, totalChunks);
  const deadlineReviewed = Math.min(ANALYSIS_LIMITS.deadlineChars, joinedChunkChars);

  const coverageComplete =
    summaryReviewed >= rawTextLength &&
    riskReviewed >= totalChunks &&
    clauseReviewed >= titledChunks &&
    comparisonReviewed >= totalChunks &&
    deadlineReviewed >= joinedChunkChars;

  const coverageNote = coverageComplete
    ? `Reviewed all ${totalChunks} section${totalChunks === 1 ? '' : 's'} of this contract.`
    : `Partial review: risks were scanned in ${riskReviewed} of ${totalChunks} sections selected across the contract, ` +
      `clauses in ${clauseReviewed} of ${titledChunks} titled sections spread through the document, and the summary ` +
      `read the first ${summaryReviewed.toLocaleString('en-US')} of ${rawTextLength.toLocaleString('en-US')} characters. ` +
      `Not every section was reviewed by this analysis. Use Ask to check a specific clause anywhere in the document.`;

  return {
    total_chunks: totalChunks,
    titled_chunks: titledChunks,
    summary_chars_reviewed: summaryReviewed,
    summary_chars_total: rawTextLength,
    risk_chunks_reviewed: riskReviewed,
    clause_chunks_reviewed: clauseReviewed,
    comparison_chunks_reviewed: comparisonReviewed,
    deadline_chars_reviewed: deadlineReviewed,
    deadline_chars_total: joinedChunkChars,
    coverage_complete: coverageComplete,
    coverage_note: coverageNote,
  };
}

/** Remove model self-reported confidence before anything is stored or shown. */
export function stripConfidence<T extends Record<string, any>>(items: T[]): T[] {
  return items.map((item) => {
    if (!item || typeof item !== 'object' || !('confidence' in item)) return item;
    const { confidence: _dropped, ...rest } = item;
    return rest as T;
  });
}
