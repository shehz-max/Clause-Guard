import { generateText } from 'ai';
import { models } from '../groq';
import { ChunkMatch } from './hybrid-search';
import { parseLlmJson } from '../llm-json';

import { deterministicRelevantChunks, queryTerms } from './relevance';

export { deterministicRelevantChunks, queryTerms } from './relevance';

export async function evaluateRetrievalRelevance(query: string, chunks: ChunkMatch[]): Promise<ChunkMatch[]> {
  if (!chunks || chunks.length === 0) return [];

  // Truncated excerpts: full chunks burst the per-minute token budget
  // alongside rerank + answer calls and the gate 429'd into refusal.
  const chunksText = chunks.map((c, i) => `[Chunk ${i}] ${c.clause_title || ''}:\n${c.content.slice(0, 900)}\n`).join('---\n');

  const prompt = `
You are a legal document relevance evaluator.
Given the user query: "${query}"

Evaluate if each of the following retrieved contract chunks contains information that is explicitly relevant to answering the query.
Be strict; mark true only when the chunk directly states information needed to answer the query.
If it is completely unrelated, mark it false.

${chunksText}

Return exactly a JSON array of booleans indicating relevance, in the same order as the chunks provided. No markdown, no explanation, only the JSON array like: [true, false, true, ...]
`;

  try {
    const { text } = await generateText({
      model: models.fast,
      prompt: prompt,
      maxTokens: 100,
    });

    const evaluation: boolean[] = parseLlmJson<boolean[]>(text);

    if (!Array.isArray(evaluation) || evaluation.length !== chunks.length) {
       console.warn('CRAG evaluation length mismatch, using deterministic fallback.');
       return deterministicRelevantChunks(query, chunks);
    }

    const relevant = chunks.filter((_, i) => evaluation[i] === true);
    if (relevant.length > 0) return relevant;
    // All-false from the model, but a chunk whose TITLE names the asked
    // topic is not a missing clause: strictness must not refuse it.
    return chunks.filter((c) => {
      const title = (c.clause_title || '').toLowerCase();
      return queryTerms(query).some((t) => title.includes(t));
    });
  } catch (err) {
    console.error('Error in Corrective RAG evaluation, using deterministic fallback:', err);
    return deterministicRelevantChunks(query, chunks);
  }
}
