import { createGroq } from '@ai-sdk/groq'

const groq = createGroq({
  apiKey: process.env.GROQ_API_KEY,
})

// Default model for generation
// Groq deprecated the Llama 3.1/3.3 chat models on this account
// (verified 16 Dec 2026: both return HTTP 404, key itself works).
// gpt-oss models are the verified replacements.
export const DEFAULT_MODEL = 'openai/gpt-oss-20b'
export const QUALITY_MODEL = 'openai/gpt-oss-120b'

// Groq client for AI SDK
export const groqClient = groq(DEFAULT_MODEL)

// Model configurations for different tasks
export const models = {
  // Fast model for simple tasks
  fast: groq(DEFAULT_MODEL),
  // Better quality for analysis
  quality: groq(QUALITY_MODEL),
  // Default balanced option
  default: groq(DEFAULT_MODEL),
}

// Rate limits for Groq free tier:
// - 30 RPM (requests per minute)
// - 14,400 RPD (requests per day)
// - 6,000 tokens per minute
export const GROQ_RATE_LIMITS = {
  requestsPerMinute: 30,
  requestsPerDay: 14400,
  tokensPerMinute: 6000,
}

// Gemini Free Tier Rate Limits (approximate for RAG safety)
export const GEMINI_RATE_LIMITS = {
  requestsPerMinute: 15,
  requestsPerDay: 1500,
}
