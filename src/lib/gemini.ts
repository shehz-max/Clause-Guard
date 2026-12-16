import { GoogleGenerativeAI } from '@google/generative-ai'

const genAI = new GoogleGenerativeAI((process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY)!)

// ONE embedding model + ONE dimension everywhere (documents, queries,
// knowledge base). Mixing models/dimensions makes cosine scores
// meaningless. gemini-embedding-001 supports reduced output dimensions;
// truncated vectors must be re-normalized before storage/search.
export const EMBEDDING_MODEL = 'gemini-embedding-001'
export const embeddingModel = genAI.getGenerativeModel({
  model: EMBEDDING_MODEL,
})

// Gemini model for text generation, routed EXPLICITLY to
// Flash-Lite (bundle fix, 16 Dec 2026): gemini-2.5-flash was
// silently aliased by Google to gemini-3.5-flash-lite
// (modelVersion in responses) and gemini-2.5-flash-lite is
// retired (404, Google directs to gemini-3.5-flash-lite).
// Proven on the connector key 16 Dec: 10.5k-char group prompt,
// finishReason STOP, valid JSON, ~5.7s. Free tier is
// request-limited but token-generous, unlike Groq's per-minute
// token cap — so analysis runs Gemini-primary for every group
// with Groq as fallback (group-analyzer.ts). The Google SDK has
// no internal retries, so no quota triple-burn on this side.
export const GENERATION_MODEL = 'gemini-3.5-flash-lite'
export const generativeModel = genAI.getGenerativeModel({
  model: GENERATION_MODEL,
})

/** One Gemini generation call; JSON mode when `json` is set. */
export async function generateGeminiText(
  prompt: string,
  options: { json?: boolean; maxOutputTokens?: number; signal?: AbortSignal } = {},
): Promise<string> {
  const model = genAI.getGenerativeModel({
    model: GENERATION_MODEL,
    generationConfig: {
      maxOutputTokens: options.maxOutputTokens ?? 1600,
      // Deterministic gates/analysis: temperature 0 everywhere
      // (brutal-test fix; only Ask set it before).
      temperature: 0,
      // Flash-Lite 3.5 rejects thinkingBudget (HTTP 400, proven
      // 16 Dec 2026); thinkingLevel 'minimal' is the equivalent
      // no-thinking setting (zero thoughts tokens measured), so
      // thinking cannot eat maxOutputTokens and truncate JSON.
      thinkingConfig: { thinkingLevel: 'minimal' },
      ...(options.json ? { responseMimeType: 'application/json' } : {}),
    } as any,
  })
  // Real abort: a timed-out call must stop burning quota.
  const result = await model.generateContent(prompt, { signal: options.signal } as any)
  const finishReason = (result.response as any)?.candidates?.[0]?.finishReason
  if (finishReason === 'MAX_TOKENS') {
    throw new Error('Gemini response truncated (MAX_TOKENS)')
  }
  const text = result.response.text()
  if (!text || !text.trim()) throw new Error('Gemini returned empty text')
  return text
}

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

function normalize(values: number[]): number[] {
  if (!Array.isArray(values) || values.length !== EMBEDDING_DIMENSION) {
    throw new Error(
      `Embedding dimension mismatch: expected ${EMBEDDING_DIMENSION}, got ${values?.length ?? 'none'}`
    )
  }
  const norm = Math.sqrt(values.reduce((sum, v) => sum + v * v, 0))
  if (!norm || !Number.isFinite(norm)) {
    throw new Error('Embedding normalization failed')
  }
  return values.map((v) => v / norm)
}

// Generate embeddings in batches of 50 texts. The provider counts
// every text in a batch against the per-minute quota (free tier:
// 100 texts/min), so a many-chunk contract can 429 mid-upload even
// though each batch request itself is small. On 429, wait the
// provider's own retryDelay (capped, with a total wait budget that
// fits the 60s upload function) and retry only the failed batch —
// never re-embed batches that already succeeded.
export function parseRetryDelayMs(message: string): number | null {
  const quoted = message.match(/retryDelay["']?\s*[:=]\s*["']?([\d.]+)s/i)
  if (quoted) return Math.ceil(parseFloat(quoted[1]) * 1000)
  const plain = message.match(/retry in ([\d.]+)s/i)
  if (plain) return Math.ceil(parseFloat(plain[1]) * 1000)
  return null
}

export async function generateEmbeddings(texts: string[]): Promise<number[][]> {
  const BATCH = 50
  const CONCURRENCY = 3
  const batches: { start: number; slice: string[] }[] = []
  for (let i = 0; i < texts.length; i += BATCH) batches.push({ start: i, slice: texts.slice(i, i + BATCH) })
  const out: number[][] = new Array(texts.length)
  let waitBudgetMs = 40000
  let cursor = 0
  // Parallel batches (order preserved): sequential batches made
  // indexing latency = batches x round-trip even when quota allowed.
  async function worker() {
    while (cursor < batches.length) {
      const batch = batches[cursor++]
      let attempt = 0
      for (;;) {
        try {
          const result = await embeddingModel.batchEmbedContents({
            requests: batch.slice.map((text) => ({
              content: { role: 'user', parts: [{ text }] },
              outputDimensionality: EMBEDDING_DIMENSION,
            })) as any,
          })
          if (!result.embeddings || result.embeddings.length !== batch.slice.length) {
            throw new Error('Embedding batch returned an unexpected count')
          }
          result.embeddings.forEach((e: any, j: number) => { out[batch.start + j] = normalize(e.values) })
          break
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error)
          const isQuota = /\b429\b|RESOURCE_EXHAUSTED|quota/i.test(message)
          attempt++
          if (!isQuota || attempt > 3 || waitBudgetMs <= 0) throw error
          const delay = Math.min(parseRetryDelayMs(message) ?? attempt * 5000, 25000, waitBudgetMs)
          console.error(`Embedding batch at ${batch.start} quota-limited (attempt ${attempt}), waiting ${delay}ms`)
          waitBudgetMs -= delay
          await new Promise((resolve) => setTimeout(resolve, delay))
        }
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, batches.length) }, worker))
  return out
}
