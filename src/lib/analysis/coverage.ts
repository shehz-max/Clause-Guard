/**
 * Analysis coverage honesty (P0 audit fix).
 *
 * Each analysis step reads only a bounded head of the contract. Those
 * bounds live here, are imported by the analyzers themselves (so the
 * recorded coverage can never drift from what was actually read), and
 * are recorded in analyses.metadata so the UI can label partial
 * coverage instead of implying a full-contract review.
 */
export const ANALYSIS_LIMITS = {
  /** summarizer: characters of raw text read */
  summaryChars: 20000,
  /** risk-detector: leading chunks read */
  riskChunks: 15,
  /** clause-analyzer: leading titled chunks read */
  clauseChunks: 10,
  /** comparator: leading chunks read */
  comparisonChunks: 10,
  /** negotiation-generator: leading chunks read as context */
  negotiationChunks: 10,
  /** deadline-extractor: characters of joined chunk text read */
  deadlineChars: 18000,
} as const;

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
    : `Partial review: risks were scanned in the first ${riskReviewed} of ${totalChunks} sections, ` +
      `clauses in the first ${clauseReviewed} of ${titledChunks} titled sections, and the summary ` +
      `read the first ${summaryReviewed.toLocaleString('en-US')} of ${rawTextLength.toLocaleString('en-US')} characters. ` +
      `Later sections were not reviewed by this analysis. Use Ask to check a specific clause anywhere in the document.`;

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
