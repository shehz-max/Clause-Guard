import { hybridSearchChunks } from './hybrid-search';
import { generateCitationMap, formatContextWithCitations } from './citations';
import { rerankLegalChunks } from './reranker';
import { evaluateRetrievalRelevance } from './corrective-rag';
import { toCheckedSections, type CheckedSection } from './refusal';
import { deterministicRelevantChunks, lexicalRank, queryTerms } from './relevance';
import type { ChunkMatch } from './hybrid-search';

export type RagRefusal = 'not_in_document' | null;

/**
 * Prime logic: Cite-or-Refuse.
 * The contract is the only source of truth for contract answers.
 * The general knowledge base never supplements a contract answer,
 * and no relevant clause means a typed refusal, never a guess.
 */
export async function processRagQuery(query: string, documentId: string) {
  const initialChunks = await hybridSearchChunks(query, documentId, 15, 0.4, 0.6);

  if (initialChunks.length === 0) {
    return {
      citationMap: {},
      baseChunks: [],
      refusal: 'not_in_document' as RagRefusal,
      promptContext: '',
      checkedSections: [] as CheckedSection[],
      closestClause: null as ChunkMatch | null,
    };
  }

  // Speed fast path: when a clause TITLE names the asked topic and
  // deterministic relevance confirms evidence, the reranker + CRAG
  // LLM calls add seconds without changing the outcome — skip both.
  // Ambiguous queries keep the full LLM gate (cite-or-refuse intact).
  const terms = queryTerms(query);
  const titleMatch = initialChunks.some((c) =>
    terms.some((t) => (c.clause_title || '').toLowerCase().includes(t)),
  );
  const deterministic = titleMatch
    ? deterministicRelevantChunks(query, lexicalRank(query, initialChunks)).slice(0, 5)
    : [];
  let rerankedChunks;
  let relevantChunks;
  if (deterministic.length > 0) {
    rerankedChunks = deterministic;
    relevantChunks = deterministic;
  } else {
    rerankedChunks = await rerankLegalChunks(query, initialChunks, 5);
    relevantChunks = await evaluateRetrievalRelevance(query, rerankedChunks);
  }

  if (relevantChunks.length === 0) {
    // Refusal shows its work: the sections the gate actually checked
    // and the nearest retrieved clause (cited as [1] by the caller).
    const closestClause = rerankedChunks[0] ?? initialChunks[0] ?? null;
    return {
      citationMap: closestClause ? generateCitationMap([closestClause]) : {},
      baseChunks: [],
      refusal: 'not_in_document' as RagRefusal,
      promptContext: '',
      checkedSections: toCheckedSections(rerankedChunks),
      closestClause,
    };
  }

  const citationMap = generateCitationMap(relevantChunks);
  const contextText = formatContextWithCitations(relevantChunks);

  return {
    citationMap,
    baseChunks: relevantChunks,
    refusal: null as RagRefusal,
    promptContext: `DOCUMENT CONTEXT EXCERPTS:\n${contextText}`,
    checkedSections: toCheckedSections(relevantChunks),
    closestClause: null as ChunkMatch | null,
  };
}

export type { ChunkMatch } from './hybrid-search';
export { generateCitationMap, formatContextWithCitations } from './citations';
