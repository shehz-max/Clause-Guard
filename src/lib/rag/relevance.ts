import type { ChunkMatch } from './hybrid-search';

// Implicit relevance is deliberately excluded: a related clause is not
// evidence for a legal inference the contract never makes.

const STOPWORDS = new Set(['what', 'when', 'where', 'which', 'does', 'the', 'and', 'for', 'are', 'this', 'that', 'with', 'from', 'under', 'about', 'into', 'have', 'has', 'can', 'may', 'must', 'shall', 'will', 'any', 'all', 'per', 'how', 'who', 'why', 'say', 'says', 'state', 'states', 'contract', 'agreement', 'clause', 'document', 'party', 'parties']);

export function queryTerms(query: string): string[] {
  return [...new Set(query.toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/)
    .map((t) => t.replace(/^-+|-+$/g, ''))
    .filter((t) => t.length >= 4 && !STOPWORDS.has(t)))];
}

/**
 * Deterministic relevance fallback for when the LLM gate itself fails
 * (provider 429/timeout/malformed JSON). Failing closed there turned a
 * provider error into a false "not in document" refusal for clauses
 * that plainly exist (termination in the 14-page hard test). A chunk
 * passes only on strong lexical evidence: a distinctive query term in
 * its clause title, or at least two distinct terms in its text. A
 * missing topic (governing law) has neither and still refuses.
 */
export function deterministicRelevantChunks(query: string, chunks: ChunkMatch[]): ChunkMatch[] {
  const terms = queryTerms(query);
  if (terms.length === 0) return [];
  return chunks.filter((chunk) => {
    const title = (chunk.clause_title || '').toLowerCase();
    const content = (chunk.content || '').toLowerCase();
    if (terms.some((t) => title.includes(t))) return true;
    const distinctInContent = terms.filter((t) => content.includes(t)).length;
    return distinctInContent >= 2;
  });
}

/** Lexical pre-rank: title term hits weigh most, then content hits.
 *  Guarantees a clause titled with the asked topic ("20. Termination")
 *  survives into the top set even if the LLM reranker drops it. */
export function lexicalRank(query: string, chunks: ChunkMatch[]): ChunkMatch[] {
  const terms = queryTerms(query);
  return chunks.map((chunk, index) => {
    const title = (chunk.clause_title || '').toLowerCase();
    const content = (chunk.content || '').toLowerCase();
    const score = terms.reduce((sum, t) => sum + (title.includes(t) ? 10 : 0) + Math.min(content.split(t).length - 1, 5), 0);
    return { chunk, index, score };
  }).sort((a, b) => b.score - a.score || a.index - b.index).map((x) => x.chunk);
}

