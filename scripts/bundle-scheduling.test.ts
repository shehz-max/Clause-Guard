import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analysisEvidenceSnapshot } from '../src/lib/contract-status.ts';

/**
 * Bundle scheduling fixes (16 Dec 2026): starved wave window after
 * backoff, timeout counted as attempt, first-2-groups starvation,
 * subgroup-blind progress, evidence destroyed on delete.
 * Pipeline behaviour is source-asserted (it needs Supabase/providers
 * to run); the evidence snapshot is unit-tested directly.
 */
const pipeline = readFileSync(
  new URL('../src/lib/analysis/pipeline.ts', import.meta.url), 'utf8');
const statusRoute = readFileSync(
  new URL('../src/app/api/contract/status/route.ts', import.meta.url), 'utf8');
const deleteRoute = readFileSync(
  new URL('../src/app/api/contracts/[id]/route.ts', import.meta.url), 'utf8');

test('wave only starts with a fresh window; backoff cannot starve it', () => {
  assert.match(pipeline, /const MIN_GROUP_WINDOW_MS = 30000;/);
  assert.match(pipeline,
    /wait <= deadlineMs - Date\.now\(\) - MIN_GROUP_WINDOW_MS/);
  assert.match(pipeline,
    /if \(deadlineMs - Date\.now\(\) < MIN_GROUP_WINDOW_MS\) break;/);
});

test('timeout/abort and 429 do not consume group attempts', () => {
  assert.match(pipeline, /const timeoutErr = !rateLimitedErr && \(isAbortError\(err\) \|\| isTimeoutError\(err\)\);/);
  assert.match(pipeline, /const attempts = transientErr/);
  assert.match(pipeline, /timeoutAttempts >= MAX_TIMEOUT_ATTEMPTS/);
  assert.doesNotMatch(pipeline,
    /if \(!rateLimitedErr && attempts >= MAX_GROUP_ATTEMPTS\)/);
});

test('fair rotation: least-tried groups first, never-attempted first', () => {
  assert.match(pipeline,
    /\.sort\(\(a, b\) => triesOf\(a\.index\) - triesOf\(b\.index\) \|\| a\.index - b\.index\)/);
  assert.doesNotMatch(pipeline, /const wave = pending\.slice\(0, waveSize\);/);
  assert.match(pipeline, /Not attempted before analysis stopped/);
});

test('progress credits completed subgroups and caps below 100', () => {
  assert.match(pipeline, /partialCredit \+= done \/ partial\.total;/);
  assert.match(pipeline, /subgroups_done: subgroupsDone/);
  assert.match(pipeline,
    /percent: state\.phase === 'complete' \? 100 : Math\.min\(99, rawPercent\)/);
});

test('status API exposes failure reasons; delete logs evidence first', () => {
  assert.match(statusRoute, /failed_group_reasons:/);
  assert.match(statusRoute, /group_timeout_attempts:/);
  const logAt = deleteRoute.indexOf('[AnalysisEvidence]');
  const deleteAt = deleteRoute.indexOf('.delete()');
  assert.ok(logAt > -1 && deleteAt > logAt,
    'evidence snapshot must be logged before the cascade delete');
});

test('evidence snapshot carries reasons/attempts, no document text', () => {
  const snap = analysisEvidenceSnapshot({
    failed_group_reasons: { '2': 'Step group_2 timed out after 7000ms' },
    last_error: 'timed out',
    state: {
      phase: 'complete', groups_total: 4, failed_groups: [2, 3],
      attempts: { '2': 0 }, tries: { '2': 3 }, timeout_attempts: { '2': 3 },
      slices: 9, rate_limit_slices: 0,
      started_at: '2026-12-16T00:00:00Z', updated_at: '2026-12-16T00:06:00Z',
    },
  }, 'doc-1', 'contract-delete');
  assert.equal(snap.event, 'contract-delete');
  assert.deepEqual(snap.failed_groups, [2, 3]);
  assert.match(snap.failed_group_reasons['2'], /timed out/);
  assert.equal(snap.timeout_attempts['2'], 3);
  assert.equal(snap.slices, 9);
  assert.deepEqual(analysisEvidenceSnapshot(null, 'doc-2', 'reset').failed_groups, []);
});
