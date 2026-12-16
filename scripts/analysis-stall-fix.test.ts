import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { groupChunks, MAP_GROUP_MAX_CHARS, MAP_GROUP_MAX_UNITS, GROQ_GROUP_MAX_CHARS } from '../src/lib/analysis/map-reduce.ts';
import { retryDelayMs } from '../src/lib/analysis/retry.ts';

const src = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('stall fix: group sizing fits output budget, hard doc = few groups', () => {
  assert.equal(MAP_GROUP_MAX_CHARS, 12000);
  assert.equal(MAP_GROUP_MAX_UNITS, 8);
  assert.equal(GROQ_GROUP_MAX_CHARS, 6000);
  const chunks = Array.from({ length: 31 }, (_, i) => ({
    id: `c${i}`, clause_title: `${i + 1}. Clause`, page_number: 1,
    content: 'x'.repeat(1180),
  }));
  const groups = groupChunks(chunks as any);
  assert.ok(groups.length <= 5, `groups=${groups.length}`);
  assert.equal(groups.flatMap((g) => g.chunkIds).length, 31);
});

test('stall fix: real provider retry-after is honoured, not discarded', () => {
  assert.ok(retryDelayMs(new Error('429 quota, try again in 42s'), 0) >= 42000);
  const pipeline = src('src/lib/analysis/pipeline.ts');
  assert.doesNotMatch(pipeline, /retryDelayMs\(new Error\('429 rate limit'\)/);
  assert.match(pipeline, /MAX_RATE_LIMIT_SLICES = 6/);
  assert.match(pipeline, /dailyQuota/);
  assert.match(pipeline, /extractiveGroupResult\(g\)/);
});

test('stall fix: absolute deadlines at every entry point', () => {
  for (const route of [
    'src/app/api/analyze/route.ts',
    'src/app/api/analyze/continue/route.ts',
    'src/app/api/contract/status/route.ts',
    'src/app/api/upload/route.ts',
  ]) assert.match(src(route), /deadlineMs:/, route);
  assert.match(src('src/app/api/analyze/continue/route.ts'), /requestStart \+ 55000/);
  assert.match(src('src/app/api/upload/route.ts'), /uploadStartedAt \+ 55000/);
});

test('stall fix: no quota stampede routing', () => {
  const pipeline = src('src/lib/analysis/pipeline.ts');
  assert.match(pipeline, /GROUP_CONCURRENCY = 2/);
  assert.match(pipeline, /analyzeGroup\(group, group\.index % 2 === 0 \? 'gemini' : 'groq', signal\)/);
  const analyzer = src('src/lib/analysis/group-analyzer.ts');
  assert.match(analyzer, /No cross-provider fallback on a minute-window 429/);
  assert.match(analyzer, /GEMINI_MAX_OUTPUT = 4000/);
  assert.match(src('src/lib/gemini.ts'), /thinkingBudget: 0/);
  assert.match(pipeline, /Continuation chain HTTP/);
});
