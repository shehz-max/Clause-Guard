import { hybridSearchChunks } from './hybrid-search';
import { generateCitationMap, formatContextWithCitations } from './citations';
import { rerankLegalChunks } from './reranker';
import { evaluateRetrievalRelevance } from './corrective-rag';
import { toCheckedSections, type CheckedSection } from './refusal';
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

  const rerankedChunks = await rerankLegalChunks(query, initialChunks, 5);
  const relevantChunks = await evaluateRetrievalRelevance(query, rerankedChunks);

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
