import { hybridSearchChunks } from './hybrid-search';
import { generateCitationMap, formatContextWithCitations } from './citations';
import { rerankLegalChunks } from './reranker';
import { evaluateRetrievalRelevance } from './corrective-rag';
import { toCheckedSections, type CheckedSection } from './refusal';
import {
  deterministicRelevantChunks,
  lexicalRank,
  titleMatchesQuery,
  expandCrossReferences,
} from './relevance';
import type { ChunkMatch } from './hybrid-search';

export type RagRefusal = 'not_in_document' | null;

/**
 * Prime logic: Cite-or-Refuse.
 * The contract is the only source of truth for contract answers.
 * The general knowledge base never supplements a contract answer,
 * and no relevant clause means a typed refusal, never a guess.
 *
 * Brutal-test fixes: the title fast path is word-boundary (a
 * substring hit — term in Termination, late in Related — used to
 * skip both LLM gates with the wrong clause); selected evidence
 * is expanded with cross-referenced / definition chunks so
 * multi-hop questions keep their carve-outs and defined terms;
 * refusal "sections checked" lists the full retrieved pool that
 * was screened, not only the reranked subset.
 */
export async function processRagQuery(
  query: string,
  documentId: string,
  options: { signal?: AbortSignal } = {},
) {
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

  // Speed fast path: when a clause TITLE names the asked topic
  // (word-boundary) and deterministic relevance confirms evidence,
  // the reranker + CRAG LLM calls add seconds without changing the
  // outcome — skip both. Ambiguous queries keep the full LLM gate.
  const titleMatch = initialChunks.some((c) => titleMatchesQuery(query, c.clause_title));
  const deterministic = titleMatch
    ? deterministicRelevantChunks(query, lexicalRank(query, initialChunks)).slice(0, 5)
    : [];
  let rerankedChunks: ChunkMatch[];
  let relevantChunks: ChunkMatch[];
  if (deterministic.length > 0) {
    rerankedChunks = deterministic;
    relevantChunks = expandCrossReferences(deterministic, initialChunks);
  } else {
    rerankedChunks = await rerankLegalChunks(query, initialChunks, 5, options.signal);
    const gated = await evaluateRetrievalRelevance(query, rerankedChunks, options.signal);
    relevantChunks = gated.length > 0 ? expandCrossReferences(gated, initialChunks) : gated;
  }

  if (relevantChunks.length === 0) {
    const closestClause = rerankedChunks[0] ?? initialChunks[0] ?? null;
    return {
      citationMap: closestClause ? generateCitationMap([closestClause]) : {},
      baseChunks: [],
      refusal: 'not_in_document' as RagRefusal,
      promptContext: '',
      checkedSections: toCheckedSections(initialChunks),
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
