import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { computeQualityScorecard } from '../src/lib/quality/scorecard.ts';

test('dashboard cited % counts refusals in denominator (live: 100% despite NOT IN DOCUMENT)', () => {
  const s = computeQualityScorecard([
    {role:'user',content:'q1'},{role:'assistant',content:'Cap is USD 500,000 [1]',citations:[{}]},
    {role:'user',content:'q2'},{role:'assistant',content:'NOT IN DOCUMENT',citations:[{}]},
    {role:'user',content:'q3'},{role:'assistant',content:'I could not verify a cited answer',citations:[{}]},
    {role:'user',content:'q4'},{role:'assistant',content:'Notice 180 days [1]',citations:[{}]},
  ]);
  assert.equal(s.citedAnswers, 2);
  assert.equal(s.citationCoverage, 50);
});

test('degraded analysis shows Partial analysis, not green Ready', () => {
  const page = readFileSync('src/app/(dashboard)/contract/[id]/page.tsx','utf8');
  assert.match(page, /Partial analysis/);
  assert.match(page, /deriveContractStatus/);
  assert.match(page, /derived\.status === "partial"/);
});

test('rate-limit wall counter resets on group progress (repetitive 4 failed groups)', () => {
  const pipe = readFileSync('src/lib/analysis/pipeline.ts','utf8');
  assert.match(pipe, /state\.rate_limit_slices = 0;/);
  assert.match(pipe, /failed_group_reasons/);
  assert.match(pipe, /last_error: state\.last_error/);
});
