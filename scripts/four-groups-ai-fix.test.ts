import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  groupChunks,
  splitGroup,
  collectSubgroupParts,
  GROQ_GROUP_MAX_CHARS,
  GROQ_TPM_BUCKET_TOKENS,
  groqSubgroupReservedTokens,
} from '../src/lib/analysis/map-reduce.ts';
import {
  attachProviderError,
  classifyProviderError,
  dailyDeadProvidersOf,
  isSyntheticBucketOnly,
  rateLimitWallDecision,
  routeProvider,
  SYNTHETIC_BUCKET_MARKER,
} from '../src/lib/analysis/provider-quota.ts';

const src = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

const dailyGemini = () => {
  const err: any = new Error('429 RESOURCE_EXHAUSTED quota exceeded, retry in 34s');
  err.details = [{ violations: [{ quotaId: 'GenerateRequestsPerDayPerProjectPerModel-FreeTier' }] }];
  return attachProviderError(err, 'gemini');
};
const minuteGroq = () =>
  attachProviderError(new Error('429 rate limit: tokens per minute, try again in 20s'), 'groq');
const dailyGroq = () =>
  attachProviderError(
    new Error('429 rate limit: tokens per day (TPD), try again in 6m50.832s'),
    'groq',
  );
const syntheticBucket = () =>
  attachProviderError(
    new Error(`429 rate limit: ${SYNTHETIC_BUCKET_MARKER}, retry in 42s`),
    'groq',
  );
const combined = (a: any, b: any) => {
  const err: any = new Error(`first failed: ${a.message}; fallback failed: ${b.message}`);
  err.cause = a;
  err.fallbackCause = b;
  err.providerErrors = { ...a.providerErrors, ...b.providerErrors };
  return err;
};

test('1: wall counter resets on progress, increments only on zero-progress slices', () => {
  const base = { errors: [minuteGroq()], maxSlices: 6 };
  // Progress slice: counter resets even though a 429 happened.
  assert.equal(
    rateLimitWallDecision({ ...base, waveProgress: true, priorSlices: 5 }).nextSlices,
    0,
  );
  // Zero-progress slice: increments by one, degrades only at the cap.
  const one = rateLimitWallDecision({ ...base, waveProgress: false, priorSlices: 0 });
  assert.equal(one.nextSlices, 1);
  assert.equal(one.degrade, false);
  const wall = rateLimitWallDecision({ ...base, waveProgress: false, priorSlices: 5 });
  assert.equal(wall.nextSlices, 6);
  assert.equal(wall.degrade, true);
  assert.equal(wall.degradeReason, 'zero_progress_wall');
  // retryFailedOnly resets the persisted counter (source pin).
  const pipeline = src('src/lib/analysis/pipeline.ts');
  assert.match(pipeline, /options\.retryFailedOnly[\s\S]{0,900}state\.rate_limit_slices = 0;/);
});

test('2: Groq subgroup pair fits the 5500 TPM bucket; synthetic 429 never counts toward wall', () => {
  assert.ok(GROQ_GROUP_MAX_CHARS >= 2000 && GROQ_GROUP_MAX_CHARS <= 3000);
  assert.ok(
    groqSubgroupReservedTokens() * 2 <= GROQ_TPM_BUCKET_TOKENS,
    `pair reserves ${groqSubgroupReservedTokens() * 2} > ${GROQ_TPM_BUCKET_TOKENS}`,
  );
  // A full 12k group splits into bucket-sized subgroups, text intact.
  const big = groupChunks([
    { id: 'c1', clause_title: '1. Huge', content: 'Obligation text here. '.repeat(520) },
  ])[0];
  const subs = splitGroup(big, GROQ_GROUP_MAX_CHARS);
  assert.ok(subs.length >= 4);
  assert.ok(subs.every((g) => g.chars <= GROQ_GROUP_MAX_CHARS));
  assert.equal(
    subs.flatMap((g) => g.units.map((u) => u.text)).join(''),
    big.units.map((u) => u.text).join(''),
  );
  // Synthetic marker still matches the error groq.ts actually throws.
  assert.match(src('src/lib/groq.ts'), new RegExp(SYNTHETIC_BUCKET_MARKER));
  assert.equal(isSyntheticBucketOnly(syntheticBucket()), true);
  assert.equal(classifyProviderError(syntheticBucket()).synthetic_bucket, true);
  // Zero-progress synthetic slices leave the counter untouched and
  // never degrade, however many pile up.
  const decision = rateLimitWallDecision({
    errors: [syntheticBucket()],
    waveProgress: false,
    priorSlices: 5,
    maxSlices: 6,
  });
  assert.equal(decision.syntheticOnly, true);
  assert.equal(decision.nextSlices, 5);
  assert.equal(decision.degrade, false);
  assert.ok(decision.waitMs >= 42000 && decision.waitMs <= 120000);
});

test('2: completed Groq subgroups persist on failure and resume, never restart', async () => {
  const chars = [2600, 2600, 2600, 1200];
  const ran: number[] = [];
  let failure: any;
  try {
    await collectSubgroupParts(chars, undefined, undefined, async (i) => {
      ran.push(i);
      if (i === 2) throw syntheticBucket();
      return `part-${i}`;
    });
  } catch (err) {
    failure = err;
  }
  assert.deepEqual(ran, [0, 1, 2]);
  assert.deepEqual(Object.keys(failure.partialParts).sort(), ['0', '1']);
  assert.equal(failure.partialTotal, 4);
  assert.deepEqual(failure.partialSubgroupChars, chars);

  // Next slice resumes at subgroup 2; finished parts are not re-bought.
  const resumed: number[] = [];
  const parts = await collectSubgroupParts(
    chars,
    failure.partialParts,
    failure.partialSubgroupChars,
    async (i) => {
      resumed.push(i);
      return `part-${i}`;
    },
  );
  assert.deepEqual(resumed, [2, 3]);
  assert.deepEqual(parts, ['part-0', 'part-1', 'part-2', 'part-3']);

  // A changed subgroup layout invalidates stale resume parts.
  const reran: number[] = [];
  await collectSubgroupParts(chars, failure.partialParts, [3000, 3000, 2000], async (i) => {
    reran.push(i);
    return `part-${i}`;
  });
  assert.deepEqual(reran, [0, 1, 2, 3]);

  // Pipeline persists parts in state and passes them back as resume.
  const pipeline = src('src/lib/analysis/pipeline.ts');
  assert.match(pipeline, /partial_group_parts/);
  assert.match(pipeline, /resumeParts: partial\?\.parts/);
  assert.match(pipeline, /err\?\.partialParts/);
});

test('3: degrade only when BOTH providers daily-dead; daily+minute routes healthy', () => {
  // daily (gemini) + minute (groq): no degrade, wait on the minute
  // window (20s), not the daily provider's long wait.
  const mixed = rateLimitWallDecision({
    errors: [combined(dailyGemini(), minuteGroq())],
    waveProgress: false,
    priorSlices: 0,
    maxSlices: 6,
  });
  assert.equal(mixed.bothProvidersDaily, false);
  assert.equal(mixed.degrade, false);
  assert.deepEqual(mixed.dailyDeadProviders, ['gemini']);
  assert.ok(mixed.waitMs >= 20000 && mixed.waitMs < 60000, `waitMs=${mixed.waitMs}`);
  // Remaining groups route to groq (healthy), groq-preferred unchanged.
  assert.equal(routeProvider('gemini', mixed.dailyDead), 'groq');
  assert.equal(routeProvider('groq', mixed.dailyDead), 'groq');

  // Both daily in one combined error: degrade.
  const both = rateLimitWallDecision({
    errors: [combined(dailyGemini(), dailyGroq())],
    waveProgress: true,
    priorSlices: 0,
    maxSlices: 6,
  });
  assert.equal(both.bothProvidersDaily, true);
  assert.equal(both.degrade, true);
  assert.equal(both.degradeReason, 'both_providers_daily');

  // Daily evidence accumulated across slices: gemini died earlier,
  // groq dies now -> both dead -> degrade. Stale marks (>12h) expire.
  const now = Date.now();
  const accumulated = rateLimitWallDecision({
    errors: [dailyGroq()],
    priorDailyDead: { gemini: now - 60000 },
    waveProgress: false,
    priorSlices: 0,
    maxSlices: 6,
    now,
  });
  assert.equal(accumulated.degrade, true);
  const stale = rateLimitWallDecision({
    errors: [dailyGroq()],
    priorDailyDead: { gemini: now - 13 * 60 * 60 * 1000 },
    waveProgress: false,
    priorSlices: 0,
    maxSlices: 6,
    now,
  });
  assert.equal(stale.bothProvidersDaily, false);
  assert.equal(stale.degrade, false);
  assert.equal(routeProvider('gemini', { gemini: now - 13 * 60 * 60 * 1000 }, now), 'gemini');

  // Structured attribution survives combination; a combined message
  // alone (no provider attribution) cannot prove both are dead.
  assert.deepEqual(dailyDeadProvidersOf(combined(dailyGemini(), minuteGroq())), ['gemini']);
  const unattributed = rateLimitWallDecision({
    errors: [new Error('429 quota per day exceeded')],
    waveProgress: false,
    priorSlices: 0,
    maxSlices: 6,
  });
  assert.equal(unattributed.degrade, false);
});

test('4: failed_group_reasons cleared on group success', () => {
  const pipeline = src('src/lib/analysis/pipeline.ts');
  assert.match(
    pipeline,
    /outcome\.status === 'fulfilled'[\s\S]{0,1200}delete state\.failed_group_reasons\[String\(group\.index\)\]/,
  );
  // Degraded remaining groups still get a recorded reason.
  assert.match(pipeline, /degradeRemaining\('Both providers daily quota exhausted'\)/);
});
