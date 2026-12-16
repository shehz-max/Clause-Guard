import { createGroq } from '@ai-sdk/groq'

/**
 * gpt-oss models are REASONING models: at the default (medium)
 * effort one analysis subgroup burned 2,046 reasoning tokens and
 * truncated inside reasoning with empty content (proven 16 Dec
 * 2026, 4-groups root cause). reasoning_effort 'low' measured 5
 * reasoning tokens, finishReason stop, valid JSON, 3/3 runs.
 * @ai-sdk/groq 1.0.0 silently DROPS providerOptions, so the field
 * is injected into the request body here; callers also pass
 * providerOptions for when the SDK learns to forward it.
 */
export const GROQ_REASONING_EFFORT = 'low';

export function withGroqReasoningEffort(body: string): string {
  try {
    const parsed = JSON.parse(body);
    if (typeof parsed?.model === 'string' && parsed.model.startsWith('openai/gpt-oss')) {
      parsed.reasoning_effort = GROQ_REASONING_EFFORT;
      return JSON.stringify(parsed);
    }
  } catch { /* non-JSON body: pass through untouched */ }
  return body;
}

const groq = createGroq({
  apiKey: process.env.GROQ_API_KEY,
  fetch: async (input: any, init: any) => {
    if (init && typeof init.body === 'string') {
      init = { ...init, body: withGroqReasoningEffort(init.body) };
    }
    return fetch(input, init);
  },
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

/**
 * Groq TPM pacing (brutal-test fix). Stated free-tier limit is
 * 6,000 tokens/minute for the fast model; one old analysis group
 * alone was ~6.1k tokens and parallel waves multiplied that, so
 * 429s were structural, not bad luck. Fast-model calls now reserve
 * estimated tokens (prompt chars/4 + output cap) in a rolling
 * 60s window: callers either wait for room (analysis groups,
 * bounded by their abort signal) or fail fast as a synthetic 429
 * (relevance gates, which have a deterministic fallback) instead
 * of burning a real request into the wall. In-process only —
 * across serverless instances the provider 429 + requeue path
 * (which no longer counts as an attempt) is the backstop.
 */
export function estimateTokens(chars: number, maxOutputTokens: number): number {
  return Math.ceil(chars / 4) + maxOutputTokens;
}

export class TokenBucket {
  private calls: { at: number; tokens: number }[] = [];
  private limitPerMinute: number;
  private now: () => number;
  constructor(limitPerMinute: number = 5500, now: () => number = Date.now) {
    this.limitPerMinute = limitPerMinute;
    this.now = now;
  }
  /** Milliseconds until `tokens` fit the rolling window (0 = now). */
  waitMs(tokens: number): number {
    const cutoff = this.now() - 60000;
    this.calls = this.calls.filter((c) => c.at > cutoff);
    let used = this.calls.reduce((n, c) => n + c.tokens, 0);
    if (used + tokens <= this.limitPerMinute) return 0;
    for (const call of this.calls) {
      used -= call.tokens;
      if (used + tokens <= this.limitPerMinute) {
        return Math.max(0, call.at + 60000 - this.now());
      }
    }
    return 60000;
  }
  reserve(tokens: number): void {
    this.calls.push({ at: this.now(), tokens });
  }
}

const groqFastBucket = new TokenBucket(GROQ_RATE_LIMITS.tokensPerMinute - 500);
let groqFastQueue: Promise<unknown> = Promise.resolve();

/**
 * Run a Groq fast-model call inside the TPM budget, serialised so
 * parallel waves cannot reserve against the same stale window.
 * Throws a 429-shaped error when the wait exceeds `maxWaitMs`.
 */
export async function withGroqFastBudget<T>(
  estimatedTokens: number,
  maxWaitMs: number,
  signal: AbortSignal | undefined,
  run: () => Promise<T>,
): Promise<T> {
  const task = async (): Promise<T> => {
    const wait = groqFastBucket.waitMs(estimatedTokens);
    if (wait > maxWaitMs) {
      throw new Error(`429 rate limit: Groq TPM budget full, retry in ${Math.ceil(wait / 1000)}s`);
    }
    if (wait > 0) {
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(resolve, wait);
        signal?.addEventListener('abort', () => {
          clearTimeout(timer);
          reject(new Error('Aborted while waiting for Groq TPM budget'));
        }, { once: true });
      });
    }
    if (signal?.aborted) throw new Error('Aborted before Groq call');
    groqFastBucket.reserve(estimatedTokens);
    return run();
  };
  const result = groqFastQueue.then(task, task);
  groqFastQueue = result.catch(() => undefined);
  return result;
}
