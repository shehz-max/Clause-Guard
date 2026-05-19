import { hybridSearchChunks, hybridSearchKnowledgeBase } from './hybrid-search';
import { generateCitationMap, formatContextWithCitations } from './citations';
import { rerankLegalChunks } from './reranker';
import { evaluateRetrievalRelevance } from './corrective-rag';

export async function processRagQuery(query: string, documentId: string) {
  // 1. Initial Retrieval (High Recall)
  // Retrieve 15 chunks to ensure we don't miss nuanced information
  const initialChunks = await hybridSearchChunks(query, documentId, 15, 0.4, 0.6);
  
  if (initialChunks.length === 0) {
    // No chunks found - try KB search as fallback
    const kbMatches = await hybridSearchKnowledgeBase(query, undefined, 5);
    const kbResults = kbMatches.length > 0 
      ? kbMatches.map((kb, i) => `[KB-${i + 1}] Category: ${kb.category}\n${kb.content}`).join('\n\n')
      : '';
    
    return {
      citationMap: {},
      baseChunks: [],
      promptContext: kbResults 
        ? `GENERAL LEGAL KNOWLEDGE BASE:\n${kbResults}`
        : 'No relevant document content or knowledge base entries found.'
    };
  }
  
  // 2. Legal Reranking (High Precision)
  // Use Judge AI to narrow down to the 5 most relevant clauses
  const rerankedChunks = await rerankLegalChunks(query, initialChunks, 5);
  
  // 3. Corrective RAG - Evaluate retrieval quality
  // Filter out irrelevant chunks using LLM evaluation
  const relevantChunks = await evaluateRetrievalRelevance(query, rerankedChunks);
  
  // 4. Supplement with Knowledge Base if relevant chunks are insufficient
  let kbResults = '';
  if (relevantChunks.length < 3) {
    // KB fallback with relevance check
    const kbMatches = await hybridSearchKnowledgeBase(query, undefined, 5);
    if (kbMatches.length > 0) {
      // Format KB results with citations
      kbResults = kbMatches.map((kb, i) => `[KB-${i + 1}] Category: ${kb.category}\n${kb.content}`).join('\n\n');
    }
  }

  // 5. Citation Mapping
  const citationMap = generateCitationMap(relevantChunks);
  const contextText = formatContextWithCitations(relevantChunks);

  return {
    citationMap,
    baseChunks: relevantChunks,
    promptContext: `
DOCUMENT CONTEXT EXCERPTS:
${contextText || '(No directly relevant contract clauses found in document)'}

${kbResults ? `\nGENERAL LEGAL KNOWLEDGE BASE (Best Practices / Examples):\n${kbResults}` : ''}
    `.trim()
  };
}

// Export for use in chat route
export type { ChunkMatch } from './hybrid-search';
export { generateCitationMap, formatContextWithCitations } from './citations';