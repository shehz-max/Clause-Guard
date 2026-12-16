import type { ChunkMatch } from './hybrid-search';

export interface CitationMap {
  [citationNumber: string]: ChunkMatch;
}

/**
 * Persisted citation shape stored on chat_messages.citations (JSONB).
 * This is what makes a citation survive a refresh pointing at the exact
 * chunk it was issued for, instead of falling back to another answer's
 * map. Keep it small: ids and labels only, never chunk text.
 */
export interface PersistedCitation {
  citation_number: number; // 1-based, matches the [n] in the answer text
  chunk_id: string;
  page_number: number | null;
  clause_title: string | null;
  char_start: number | null;
  char_end: number | null;
}

export function generateCitationMap(chunks: ChunkMatch[]): CitationMap {
  const map: CitationMap = {};
  chunks.forEach((chunk, index) => {
    map[(index + 1).toString()] = chunk;
  });
  return map;
}

export function toPersistedCitations(map: CitationMap): PersistedCitation[] {
  return Object.entries(map)
    .map(([number, chunk]) => ({
      citation_number: parseInt(number, 10),
      chunk_id: chunk.id,
      page_number: chunk.page_number ?? null,
      clause_title: chunk.clause_title ?? null,
      char_start: chunk.char_start ?? null,
      char_end: chunk.char_end ?? null,
    }))
    .filter((c) => Number.isFinite(c.citation_number) && typeof c.chunk_id === 'string')
    .sort((a, b) => a.citation_number - b.citation_number);
}

export function formatContextWithCitations(chunks: ChunkMatch[]): string {
  return chunks.map((chunk, index) => {
    return `[${index + 1}] Section: ${chunk.clause_title || 'Unknown Section'}\n${chunk.content}`;
  }).join('\n\n');
}
