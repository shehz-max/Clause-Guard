/**
 * Indexing gate: a document is only "whole" when every chunk that
 * was counted at upload time is present in the database.
 *
 * Brutal test: an upload killed mid-insert left partial chunks
 * behind and analysis/Ask treated the fragment as the complete
 * contract. Upload now records chunk_count up front, sets
 * indexed_at only after all batches land, and every consumer
 * (analysis pipeline, Ask, analyze route) checks this gate first.
 *
 * Legacy rows (pre-migration 013) have chunk_count/indexed_at null;
 * they cannot be distinguished from complete, so they pass — the
 * gate bites exactly on rows the new upload path created.
 */
export interface IndexingFields {
  status?: string | null;
  chunk_count?: number | null;
  indexed_at?: string | null;
  created_at?: string | null;
}

export type IndexingState =
  | { state: 'complete' }
  | { state: 'indexing' }
  | { state: 'incomplete'; expected: number; actual: number }
  | { state: 'stale-indexing' };

/** Upload indexing runs inside one 60s function; anything still
 *  'indexing' after this was killed mid-flight. */
export const INDEXING_STALE_MS = 15 * 60 * 1000;

export function assessIndexing(
  doc: IndexingFields,
  actualChunkCount?: number | null,
  now: number = Date.now(),
): IndexingState {
  const expected = typeof doc.chunk_count === 'number' ? doc.chunk_count : null;
  const indexed = Boolean(doc.indexed_at);

  if (doc.status === 'error' && expected !== null && !indexed) {
    return { state: 'incomplete', expected, actual: actualChunkCount ?? 0 };
  }
  if (doc.status === 'indexing' || (expected !== null && !indexed)) {
    const created = doc.created_at ? new Date(doc.created_at).getTime() : NaN;
    if (Number.isFinite(created) && now - created > INDEXING_STALE_MS) {
      return { state: 'stale-indexing' };
    }
    return { state: 'indexing' };
  }
  if (expected !== null && actualChunkCount !== null && actualChunkCount !== undefined &&
      actualChunkCount !== expected) {
    return { state: 'incomplete', expected, actual: actualChunkCount };
  }
  return { state: 'complete' };
}

export const INDEXING_MESSAGE =
  'This contract is still being indexed. Please wait a moment and try again.';
export const INCOMPLETE_MESSAGE =
  'This contract did not finish indexing, so it cannot be analysed as a complete document. Please delete it and upload again.';
