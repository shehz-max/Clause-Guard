import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isDailyQuotaError, providerErrorText } from '../src/lib/prompt-guard.ts';
import { retryDelayMs } from '../src/lib/analysis/retry.ts';
import { rewriteFollowUpQuery } from '../src/lib/rag/relevance.ts';
import { buildExtractiveCitedAnswer } from '../src/lib/rag/extractive-answer.ts';

const chunk = (id: string, title: string, content: string) => ({
  id, clause_title: title, content, page_number: 1, chunk_index: 0,
  char_start: 0, char_end: content.length, similarity: 0.9,
} as any);

test('4 groups: Gemini PerDay quotaId in nested details is daily, PerMinute is not', () => {
  const daily: any = new Error('429 RESOURCE_EXHAUSTED quota exceeded, retry in 34s');
  daily.details = [{ violations: [{ quotaId: 'GenerateRequestsPerDayPerProjectPerModel-FreeTier' }] }];
  assert.equal(isDailyQuotaError(daily), true);
  const minute: any = new Error('429 RESOURCE_EXHAUSTED quota exceeded, retry in 34s');
  minute.details = [{ violations: [{ quotaId: 'GenerateRequestsPerMinutePerProjectPerModel-FreeTier' }] }];
  assert.equal(isDailyQuotaError(minute), false);
  const noQuota: any = new Error('429 RESOURCE_EXHAUSTED quota exceeded for metric requests, limit: 0');
  assert.equal(isDailyQuotaError(noQuota), true);
});

test('4 groups: combined provider error keeps daily evidence; Groq compound wait parsed', () => {
  const combined: any = new Error('gemini failed; groq fallback failed: tokens per minute');
  combined.cause = new Error('quotaId GenerateRequestsPerDayPerProjectPerModel-FreeTier');
  assert.match(providerErrorText(combined), /PerDay/);
  assert.equal(isDailyQuotaError(combined), true);
  assert.ok(retryDelayMs(new Error('Rate limit reached on tokens per day (TPD). Please try again in 6m50.832s'), 0) >= 410000);
  const pipeline = readFileSync('src/lib/analysis/pipeline.ts', 'utf8');
  assert.match(pipeline, /activeDailyDeadProviders\(state\.daily_dead_providers\)\.length >= 2/);
});

test('Ask governing: this-contract wording and standalone topic do not inherit liability', () => {
  const prior = ['Is there a liability cap or indemnity clause?'];
  assert.equal(
    rewriteFollowUpQuery('What is the governing law under this contract?', prior),
    'What is the governing law under this contract?',
  );
  assert.equal(rewriteFollowUpQuery('Jurisdiction?', prior), 'Jurisdiction?');
  assert.match(rewriteFollowUpQuery('And its cap?', ['What is the liability cap?']), /liability cap/);
});

test('Ask governing: generic laws sentence is not choice of law; real clause rescues', () => {
  assert.equal(buildExtractiveCitedAnswer(
    'What is the governing law under this contract?',
    [chunk('g', '21. General', 'Each party shall comply with all applicable laws governing its business and operations.')],
  ), null);
  const real = buildExtractiveCitedAnswer(
    'What is the governing law under this contract?',
    [chunk('g', '21. General', 'This agreement shall be governed by the laws of England and Wales.')],
  );
  assert.ok(real);
  assert.match(real.text, /governed by the laws of England and Wales/);
});

test('Ask liability: fraud carve-out alone does not answer cap question', () => {
  assert.equal(buildExtractiveCitedAnswer(
    'What is the liability cap?',
    [chunk('l', '17. Liability', 'Nothing in this agreement limits liability for fraud or fraudulent misrepresentation.')],
  ), null);
  const capped = buildExtractiveCitedAnswer(
    'What is the liability cap?',
    [chunk('l', '17. Liability', 'The aggregate liability of either party shall not exceed USD 500,000.')],
  );
  assert.ok(capped);
  assert.match(capped.text, /shall not exceed USD 500,000/);
});
