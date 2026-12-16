import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  GROQ_EXPECTED_OUTPUT_TOKENS,
  GROQ_GROUP_MAX_CHARS,
  GROQ_MAX_OUTPUT_TOKENS,
  GROQ_TPM_BUCKET_TOKENS,
  groqSubgroupReservedTokens,
} from '../src/lib/analysis/map-reduce.ts';

const src = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

/**
 * Bundle proof gate (16 Dec 2026). Live measurements behind these
 * pins: Groq gpt-oss-20b subgroup prompt (~4.9k chars) with
 * reasoning_effort low = 5 reasoning tokens, ~1,230 completion,
 * finishReason stop, valid JSON, 3/3 runs (default effort was
 * 2,046 reasoning tokens, finishReason length, empty content).
 * Gemini gemini-3.5-flash-lite group prompt (10.5k chars) =
 * STOP, valid JSON; thinkingBudget 400s on it, thinkingLevel
 * minimal does not; gemini-2.5-flash-lite is retired (404).
 */

test('groq reasoning_effort low is injected into the request body', () => {
  const groq = src('src/lib/groq.ts');
  assert.match(groq, /GROQ_REASONING_EFFORT = 'low'/);
  assert.match(groq, /parsed\.reasoning_effort = GROQ_REASONING_EFFORT/);
  assert.match(groq, /withGroqReasoningEffort\(init\.body\)/);
  const analyzer = src('src/lib/analysis/group-analyzer.ts');
  assert.match(analyzer, /reasoningEffort: 'low'/);
});

test('groq cap has reasoning headroom; bucket reserves expected output', () => {
  assert.equal(GROQ_MAX_OUTPUT_TOKENS, 2400);
  assert.equal(GROQ_EXPECTED_OUTPUT_TOKENS, 1500);
  // Measured completion ~1,230 must be <70% of the cap.
  assert.ok(1230 < GROQ_MAX_OUTPUT_TOKENS * 0.7);
  assert.ok(groqSubgroupReservedTokens() * 2 <= GROQ_TPM_BUCKET_TOKENS);
  assert.equal(GROQ_GROUP_MAX_CHARS, 2400);
});

test('gemini primary explicit flash-lite, sequential pacing', () => {
  const gemini = src('src/lib/gemini.ts');
  assert.match(gemini, /GENERATION_MODEL = 'gemini-3\.5-flash-lite'/);
  assert.match(gemini, /thinkingLevel: 'minimal'/);
  assert.doesNotMatch(gemini, /thinkingBudget:/);
  const pipeline = src('src/lib/analysis/pipeline.ts');
  assert.match(pipeline, /const preferred = 'gemini' as const;/);
  assert.match(pipeline, /GROUP_CONCURRENCY = 1;/);
  assert.doesNotMatch(pipeline, /group\.index % 2/);
  const analyzer = src('src/lib/analysis/group-analyzer.ts');
  assert.match(analyzer, /provider: AnalysisProvider = 'gemini',/);
});

test('fallback symmetry: no minute-429 dead end, one fallback only', () => {
  const analyzer = src('src/lib/analysis/group-analyzer.ts');
  assert.doesNotMatch(analyzer, /isRateLimitError\(err\) && !isDailyQuotaError\(err\)/);
  assert.doesNotMatch(analyzer, /!isDailyQuotaError\(err\)\) throw err/);
  assert.match(analyzer, /fallbackUsed: true/);
  assert.match(analyzer, /options\.fallbackUsed\) throw err/);
});

test('429 and timeout do not count as failed attempts', () => {
  const pipeline = src('src/lib/analysis/pipeline.ts');
  assert.match(pipeline, /const rateLimitedErr = isRateLimit\(err\) \|\| isTimeoutError\(err\);/);
  assert.match(pipeline, /export function isTimeoutError/);
});

test('ai sdk retries disabled on groq analysis calls', () => {
  const analyzer = src('src/lib/analysis/group-analyzer.ts');
  assert.match(analyzer, /maxRetries: 0,/);
  const pipeline = src('src/lib/analysis/pipeline.ts');
  assert.match(pipeline, /maxRetries: 0, abortSignal: signal,/);
});
