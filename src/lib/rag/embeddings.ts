import { generateEmbedding, generateEmbeddings as generateGeminiEmbeddings } from '../gemini'
import { geminiRateLimiter, withRateLimit } from '../rate-limiter'

// Generate single embedding with rate limiting
export async function createEmbedding(text: string): Promise<number[]> {
  return withRateLimit(
    geminiRateLimiter,
    () => generateEmbedding(text),
    undefined,
    3
  )
}

// Batch embeddings. Quota retry lives per-batch inside
// generateGeminiEmbeddings; wrapping the whole upload in a retry
// here would re-embed (and re-bill quota for) batches that already
// succeeded when a later batch is quota-limited.
export async function createEmbeddings(texts: string[]): Promise<number[][]> {
  return generateGeminiEmbeddings(texts)
}

// Calculate cosine similarity between two embeddings
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) {
    throw new Error('Embeddings must have the same dimension')
  }
  let dotProduct = 0
  let normA = 0
  let normB = 0
  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i]
    normA += a[i] * a[i]
    normB += b[i] * b[i]
  }
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB))
}
