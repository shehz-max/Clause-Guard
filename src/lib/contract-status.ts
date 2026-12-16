/**
 * Single derived contract status — the one place that reconciles the
 * three fields that used to disagree on screen:
 *
 *   1. documents.status            ('processing' | 'analyzed' | ...)
 *   2. analyses.metadata.state     (phase, failed_groups, results)
 *   3. analyses.metadata coverage  (coverage_complete, coverage_note)
 *
 * Live defect this fixes: a contract showed "Reviewed 31 of 31
 * sections", "4 groups failed" and "Processing" at the same time.
 * The stored coverage_note counts extractive-fallback chunks as
 * reviewed, and a lost documents.status write left a terminal,
 * degraded analysis labelled Processing forever.
 *
 * Rules:
 *  - Terminal (phase 'complete', or documents.status 'analyzed')
 *    + degraded / failed groups / incomplete coverage  => 'partial',
 *    never 'processing' and never green 'ready'.
 *  - Explicit documents.status 'failed'/'error' => 'needs_attention'
 *    (a human/retry decision), even if a partial analysis exists.
 *  - Anything else still in flight => 'processing', even when some
 *    groups have already failed mid-run (degraded flag says so).
 *
 * Coverage wording is rebuilt from state.results so detailed-reviewed
 * sections and extractive-fallback sections are always split; the
 * stored coverage_note is only trusted for a clean, complete review.
 * Pure and dependency-free so dashboard, contract page, tabs and the
 * status API all derive identically (and it unit-tests under node).
 */

export type DerivedStatus =
  | 'processing'
  | 'partial'
  | 'ready'
  | 'needs_attention';

export interface CoverageSplit {
  /** Total sections (chunks), when known. */
  totalSections: number | null;
  /** Sections with a completed detailed (LLM) group result. Null
   *  when state.results is unavailable (e.g. slim dashboard rows). */
  detailedSections: number | null;
  /** Sections whose group failed and only have extractive fallback. */
  fallbackSections: number | null;
  /** Sections only covered by the provisional instant preview. */
  previewSections: number | null;
  groupsTotal: number | null;
  groupsFailed: number;
  /** Honest one-paragraph coverage wording (split, never "31/31"
   *  when groups failed). Null when nothing is known yet. */
  note: string | null;
  /** Short in-flight wording for the processing panel. */
  progressNote: string | null;
}

export interface DerivedContractStatus {
  status: DerivedStatus;
  /** Short badge label: Processing | Partial | Ready | Needs attention. */
  label: string;
  /** True when no more background work is expected. */
  terminal: boolean;
  /** Degraded = failed groups, incomplete coverage, or a failed
   *  reduce step. True mid-run too, once a group has failed. */
  degraded: boolean;
  phase: string | null;
  failedGroups: number[];
  lastError: string | null;
  coverage: CoverageSplit;
}

export interface ContractStatusInput {
  documentStatus?: string | null;
  errorMessage?: string | null;
  /** analyses.metadata (full, or the slim subset the dashboard
   *  selects: degraded, degraded_groups, coverage_complete,
   *  phase). Any subset is safe. */
  metadata?: Record<string, any> | null;
}

const LABELS: Record<DerivedStatus, string> = {
  processing: 'Processing',
  partial: 'Partial',
  ready: 'Ready',
  needs_attention: 'Needs attention',
};

function asNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function failedGroupsOf(metadata: Record<string, any>): number[] {
  const found = new Set<number>();
  const addAll = (list: unknown) => {
    if (!Array.isArray(list)) return;
    for (const item of list) {
      const n = typeof item === 'number' ? item : Number(item);
      if (Number.isInteger(n) && n >= 0) found.add(n);
    }
  };
  addAll(metadata.degraded_groups);
  addAll(metadata.state?.failed_groups);
  addAll(metadata.failed_groups);
  if (Array.isArray(metadata.failed_steps)) {
    for (const step of metadata.failed_steps) {
      const match = /^group_(\d+)$/.exec(String(step));
      if (match) found.add(Number(match[1]));
    }
  }
  return [...found].sort((a, b) => a - b);
}

function splitCoverage(
  metadata: Record<string, any>,
  failedGroups: number[],
  terminal: boolean,
  degraded: boolean,
): CoverageSplit {
  const coverage = metadata.coverage || {};
  const progress = metadata.progress || {};
  const state = metadata.state || {};
  const failed = new Set(failedGroups);

  const groupsTotal =
    asNumber(coverage.groups_total) ??
    asNumber(state.groups_total) ??
    asNumber(progress.groups_total);
  const groupsFailed =
    failedGroups.length > 0
      ? failedGroups.length
      : (asNumber(coverage.groups_failed) ?? 0);

  // Section-level split needs per-group chunk ids. Provisional
  // results are the instant extractive preview, not detailed review;
  // non-provisional results in a failed group are the terminal
  // extractive fallback, also not detailed review. Counting either
  // as "reviewed" is exactly the 31/31 defect.
  let detailed: Set<string> | null = null;
  let fallback: Set<string> | null = null;
  let preview: Set<string> | null = null;
  if (Array.isArray(state.results)) {
    detailed = new Set();
    fallback = new Set();
    preview = new Set();
    for (const result of state.results) {
      const ids = Array.isArray(result?.chunk_ids) ? result.chunk_ids : [];
      const target = result?.provisional
        ? preview
        : failed.has(result?.group_index)
          ? fallback
          : detailed;
      for (const id of ids) target.add(String(id));
    }
    // A section detailed-reviewed elsewhere is not fallback/preview.
    for (const id of detailed) {
      fallback.delete(id);
      preview.delete(id);
    }
    for (const id of fallback) preview.delete(id);
  }

  const totalSections =
    asNumber(metadata.chunks_total) ??
    asNumber(coverage.total_chunks) ??
    asNumber(progress.chunks_total) ??
    (detailed && fallback && preview
      ? detailed.size + fallback.size + preview.size || null
      : null);

  const detailedSections = detailed ? detailed.size : null;
  const fallbackSections = fallback ? fallback.size : null;
  const previewSections = preview ? preview.size : null;
  const evidencePercent = asNumber(coverage.evidence_coverage_percent);
  const evidenceText =
    evidencePercent !== null && evidencePercent < 99
      ? ` Evidence coverage: ${evidencePercent}% of contract text.`
      : '';
  const groupWord = groupsFailed === 1 ? 'group' : 'groups';
  const sectionWord = (n: number) => (n === 1 ? 'section' : 'sections');

  let note: string | null = null;
  if (groupsFailed > 0) {
    // Never reproduce the stored note here: it counts fallback
    // chunks as reviewed ("Reviewed 31 of 31 sections. 4 groups
    // could not be analyzed...").
    if (detailedSections !== null && totalSections !== null) {
      note =
        `Detailed review: ${detailedSections} of ${totalSections} sections. ` +
        `${fallbackSections ?? 0} ${sectionWord(fallbackSections ?? 0)} in ` +
        `${groupsFailed} failed ${groupWord} only have extractive fallback ` +
        `(keyword scan, not detailed analysis). ` +
        `Use Retry analysis or Ask to check those clauses.${evidenceText}`;
    } else {
      note =
        `Detailed review incomplete: ${groupsFailed}` +
        `${groupsTotal !== null ? ` of ${groupsTotal}` : ''} section ${groupWord} ` +
        `could not be analyzed after retries; those sections only have ` +
        `extractive fallback (keyword scan, not detailed analysis). ` +
        `Use Retry analysis or Ask to check those clauses.${evidenceText}`;
    }
  } else if (terminal && degraded && metadata.coverage_complete !== false) {
    // Sections all read, but a reduce step (summary/comparisons/
    // negotiation) fell back: partial, and the stored full-review
    // note must not be repeated as-is.
    note =
      (totalSections !== null
        ? `All ${totalSections} ${sectionWord(totalSections)} were read, but `
        : 'The sections were read, but ') +
      `part of this analysis could not be completed and used a ` +
      `deterministic fallback, so this review is partial.${evidenceText} ` +
      `Use Retry analysis or Ask to check a specific clause.`;
  } else if (terminal && metadata.coverage_complete === false) {
    if (
      detailedSections !== null &&
      totalSections !== null &&
      detailedSections < totalSections
    ) {
      note =
        `Detailed review: ${detailedSections} of ${totalSections} sections. ` +
        `Not every section was reviewed by this analysis. ` +
        `Use Ask to check a specific clause anywhere in the document.${evidenceText}`;
    } else if (totalSections !== null) {
      note =
        `All ${totalSections} ${sectionWord(totalSections)} were read, but ` +
        `coverage was not complete.${evidenceText} ` +
        `Use Ask to check a specific clause anywhere in the document.`;
    } else {
      note =
        'Coverage was not complete for this analysis. ' +
        'Use Ask to check a specific clause anywhere in the document.';
    }
  } else if (terminal) {
    // Clean complete review: the stored note is accurate here.
    note =
      typeof metadata.coverage_note === 'string' && metadata.coverage_note
        ? metadata.coverage_note
        : totalSections !== null
          ? `Reviewed all ${totalSections} ${sectionWord(totalSections)} of this contract, section by section.`
          : null;
  }

  let progressNote: string | null = null;
  if (!terminal && detailedSections !== null && totalSections !== null) {
    const percent =
      totalSections > 0
        ? Math.round((detailedSections / totalSections) * 100)
        : 0;
    progressNote =
      `Detailed review so far: ${detailedSections} of ${totalSections} ` +
      `sections (${percent}%).`;
    if (groupsFailed > 0 && fallbackSections) {
      progressNote +=
        ` ${fallbackSections} ${sectionWord(fallbackSections)} in ` +
        `${groupsFailed} failed ${groupWord} currently only have ` +
        `extractive fallback.`;
    }
  } else if (!terminal && groupsFailed > 0) {
    progressNote =
      `${groupsFailed} section ${groupWord} failed detailed analysis so ` +
      `far and currently only have extractive fallback.`;
  }

  return {
    totalSections,
    detailedSections,
    fallbackSections,
    previewSections,
    groupsTotal,
    groupsFailed,
    note,
    progressNote,
  };
}

export function deriveContractStatus(
  input: ContractStatusInput,
): DerivedContractStatus {
  const metadata = input.metadata || {};
  const docStatus = String(input.documentStatus || '').toLowerCase();
  const phase =
    (typeof metadata.state?.phase === 'string' && metadata.state.phase) ||
    (typeof metadata.progress?.phase === 'string' && metadata.progress.phase) ||
    (typeof metadata.phase === 'string' && metadata.phase) ||
    null;
  const failedGroups = failedGroupsOf(metadata);
  const coverageGroupsFailed = asNumber(metadata.coverage?.groups_failed) ?? 0;
  const failedSteps = Array.isArray(metadata.failed_steps)
    ? metadata.failed_steps.length
    : 0;

  const analysisTerminal = phase === 'complete' || docStatus === 'analyzed';
  const degraded =
    metadata.degraded === true ||
    failedGroups.length > 0 ||
    coverageGroupsFailed > 0 ||
    failedSteps > 0 ||
    (analysisTerminal && metadata.coverage_complete === false);

  let status: DerivedStatus;
  if (docStatus === 'failed' || docStatus === 'error') {
    status = 'needs_attention';
  } else if (analysisTerminal) {
    // Terminal-degraded is Partial, even when documents.status is
    // still 'processing' because its final write was lost.
    status = degraded ? 'partial' : 'ready';
  } else {
    status = 'processing';
  }

  const terminal = status !== 'processing';
  const lastError =
    (typeof metadata.last_error === 'string' && metadata.last_error) ||
    (typeof metadata.state?.last_error === 'string' &&
      metadata.state.last_error) ||
    (status === 'needs_attention' && input.errorMessage) ||
    null;

  return {
    status,
    label: LABELS[status],
    terminal,
    degraded,
    phase,
    failedGroups,
    lastError,
    coverage: splitCoverage(metadata, failedGroups, analysisTerminal, degraded),
  };
}

/**
 * Failure-evidence snapshot for server logs. failed_group_reasons /
 * attempts / slices live only in analyses.metadata, which is
 * cascade-deleted with the contract (and deleted outright on
 * reset), so a deleted contract took its diagnosis with it.
 * Callers log this BEFORE delete/reset/retry clears the state;
 * the log line survives the row. Reasons are already truncated
 * at write time (300 chars); no document text is included.
 */
export function analysisEvidenceSnapshot(
  metadata: Record<string, any> | null | undefined,
  documentId: string,
  event: string,
): Record<string, any> {
  const state = metadata?.state || {};
  return {
    event,
    document_id: documentId,
    phase: state.phase ?? metadata?.progress?.phase ?? null,
    groups_total: state.groups_total ?? null,
    failed_groups: state.failed_groups ?? metadata?.degraded_groups ?? [],
    failed_group_reasons:
      metadata?.failed_group_reasons ?? state.failed_group_reasons ?? {},
    attempts: state.attempts ?? {},
    tries: state.tries ?? {},
    timeout_attempts: state.timeout_attempts ?? {},
    slices: state.slices ?? null,
    rate_limit_slices: state.rate_limit_slices ?? null,
    last_error: metadata?.last_error ?? state.last_error ?? null,
    started_at: state.started_at ?? null,
    updated_at: state.updated_at ?? null,
  };
}

/** Corrected coverage wording for a terminal analysis, for summary /
 *  risks / export surfaces that only hold the analysis row. */
export function coverageNote(
  metadata: Record<string, any> | null | undefined,
): string | null {
  return deriveContractStatus({
    documentStatus: 'analyzed',
    metadata: metadata || null,
  }).coverage.note;
}
