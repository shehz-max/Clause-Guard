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

export interface CitationValidation {
  valid: boolean;
  text: string;
  citedNumbers: number[];
  invalidNumbers: number[];
  uncitedSentences: string[];
}

/**
 * Post-generation cite-or-refuse gate. A citation marker is evidence only
 * when it points at a retrieved chunk; invented/out-of-range markers are
 * removed. An answer with no surviving citation is rejected. Uncited
 * factual sentences are DROPPED, not shown: refusing the whole answer
 * because the model added one uncited intro sentence was a false
 * refusal on clauses that plainly exist (hard-test termination).
 */
export function validateAnswerCitations(text: string, citationCount: number): CitationValidation {
  const invalid = new Set<number>();
  const cited = new Set<number>();
  const cleaned = text.replace(/\[(\d+)\]/g, (marker, raw) => {
    const n = Number(raw);
    if (!Number.isInteger(n) || n < 1 || n > citationCount) {
      invalid.add(n);
      return "";
    }
    cited.add(n);
    return marker;
  }).replace(/[ \t]{2,}/g, " ").replace(/\s+([.,;:!?])/g, "$1").trim();

  // Sentence split that does not break on clause numbers ("20.1"),
  // decimals or abbreviations ("e.g.").
  const masked = cleaned.replace(/(\d)\.(\d)/g, "$1\u0001$2").replace(/\b(e\.g|i\.e|U\.S|No|Mr|Ms|Dr)\./g, "$1\u0001");
  const sentences = masked
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"\u201c\u2022])/)
    .map((part) => part.replace(/\u0001/g, ".").trim())
    .filter(Boolean);
  const isUncitedClaim = (sentence: string) => {
    if (/\[\d+\]/.test(sentence)) return false;
    if (sentence.length < 25 || /^(not in document|i could not|the contract does not state)\b/i.test(sentence)) return false;
    return /[a-z]{3,}/i.test(sentence);
  };
  const uncitedSentences = sentences.filter(isUncitedClaim);
  const kept = sentences.filter((sentence) => !isUncitedClaim(sentence));
  const keptText = kept.join(" ").trim();
  const keptCited = new Set([...keptText.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1])));

  return {
    valid: keptCited.size > 0,
    text: keptCited.size > 0 ? keptText : cleaned,
    citedNumbers: [...keptCited].sort((a, b) => a - b),
    invalidNumbers: [...invalid].sort((a, b) => a - b),
    uncitedSentences,
  };
}
