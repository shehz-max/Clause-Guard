import { GoogleGenerativeAI } from '@google/generative-ai'

const genAI = new GoogleGenerativeAI(process.env.GOOGLE_API_KEY!)

// ONE embedding model + ONE dimension everywhere (documents, queries,
// knowledge base). Mixing models/dimensions makes cosine scores
// meaningless. gemini-embedding-001 supports reduced output dimensions;
// truncated vectors must be re-normalized before storage/search.
export const EMBEDDING_MODEL = 'gemini-embedding-001'
export const embeddingModel = genAI.getGenerativeModel({
  model: EMBEDDING_MODEL,
})

// Gemini model for text generation (backup option)
export const generativeModel = genAI.getGenerativeModel({
  model: 'gemini-1.5-flash',
})

// Must match supabase vector columns + RPC signatures (migrations 004/006).
export const EMBEDDING_DIMENSION = 1536

// Rate limits for Gemini free tier:
// - 15 RPM (requests per minute)
// - 1,500 RPD (requests per day)
export const GEMINI_RATE_LIMITS = {
  requestsPerMinute: 15,
  requestsPerDay: 1500,
}

// Generate embeddings for text
export async function generateEmbedding(text: string): Promise<number[]> {
  const result = await embeddingModel.embedContent({
    content: { role: 'user', parts: [{ text }] },
    // Older SDK types omit outputDimensionality; the API accepts it.
    outputDimensionality: EMBEDDING_DIMENSION,
  } as any)

  const values = result.embedding.values
  if (!Array.isArray(values) || values.length !== EMBEDDING_DIMENSION) {
    throw new Error(
      `Embedding dimension mismatch: expected ${EMBEDDING_DIMENSION}, got ${values?.length ?? 'none'}`
    )
  }
  // Re-normalize truncated embeddings (required for cosine search).
  const norm = Math.sqrt(values.reduce((sum, v) => sum + v * v, 0))
  if (!norm || !Number.isFinite(norm)) {
    throw new Error('Embedding normalization failed')
  }
  return values.map((v) => v / norm)
}

// Generate embeddings for multiple texts (batch)
export async function generateEmbeddings(texts: string[]): Promise<number[][]> {
  const embeddings: number[][] = []
  
  for (const text of texts) {
    const embedding = await generateEmbedding(text)
    embeddings.push(embedding)
  }
  
  return embeddings
}
