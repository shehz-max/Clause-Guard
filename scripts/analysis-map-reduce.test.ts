import test from 'node:test';
import assert from 'node:assert/strict';
import {
  groupChunks,
  MAP_GROUP_MAX_CHARS,
  mergeRisks,
  mergeClauses,
  collectSummaryPoints,
  assembleSummary,
  computeFullCoverage,
  type MapResult,
} from '../src/lib/analysis/map-reduce.ts';

const chunk = (i: number, title: string, text: string) => ({
  id: `chunk-${i}`,
  content: text,
  clause_title: title,
  page_number: i + 1,
  chunk_index: i,
});

test('grouping covers every chunk and every character, in order', () => {
  const chunks = Array.from({ length: 30 }, (_, i) =>
    chunk(i, `${i + 1}. Clause ${i + 1}`, `Clause ${i + 1} text. `.repeat(120)),
  );
  const groups = groupChunks(chunks);
  const coveredIds = groups.flatMap((g) => g.chunkIds);
  assert.deepEqual([...new Set(coveredIds)], chunks.map((c) => c.id));
  const joined = groups.flatMap((g) => g.units.map((u) => u.text)).join('');
  assert.equal(joined, chunks.map((c) => c.content).join(''));
  for (const g of groups) assert.ok(g.chars <= MAP_GROUP_MAX_CHARS, `group ${g.index} chars ${g.chars}`);
});

test('oversized chunk is split into slices, never truncated', () => {
  const big = chunk(0, '1. Huge', 'x'.repeat(20000));
  const groups = groupChunks([big]);
  const units = groups.flatMap((g) => g.units);
  assert.equal(units.map((u) => u.text).join('').length, 20000);
  assert.ok(units.every((u) => u.parts === units.length));
  assert.deepEqual(units.map((u) => u.part), units.map((_, i) => i + 1));
});

test('merge risks dedupes across groups and sorts by severity', () => {
  const results: MapResult[] = [
    { group_index: 0, chunk_ids: ['a'], summary_points: [], clauses: [], key_dates: [],
      risks: [{ severity: 'medium', title: 'Uncapped liability', risk_type: 'LIABILITY', description: 'short' }] },
    { group_index: 1, chunk_ids: ['b'], summary_points: [], clauses: [], key_dates: [],
      risks: [
        { severity: 'high', title: 'Uncapped liability', risk_type: 'LIABILITY', description: 'longer description here' },
        { severity: 'low', title: 'Notice by email only', risk_type: 'GENERAL', description: 'd' },
        { severity: 'bogus', title: '', description: 'dropped' },
      ] },
  ];
  const risks = mergeRisks(results);
  assert.equal(risks.length, 2);
  assert.equal(risks[0].severity, 'high');
  assert.equal(risks[1].title, 'Notice by email only');
});

test('merge clauses: every titled chunk present, missing backfilled extractively, invented dropped', () => {
  const chunks = [
    chunk(0, '1. Services', 'The provider shall deliver the services described in Schedule 1. Fees are payable monthly.'),
    chunk(1, '2. Liability', 'Liability is uncapped for wilful misconduct.'),
    chunk(2, '3. Termination', 'Either party may terminate on 90 days written notice.'),
  ];
  const results: MapResult[] = [{
    group_index: 0, chunk_ids: ['chunk-0', 'chunk-1', 'chunk-2'], summary_points: [], risks: [], key_dates: [],
    clauses: [
      { clause_title: '1. Services', plain_english: 'Provider delivers the scheduled services.', is_standard: true },
      { clause_title: '9. Governing Law', plain_english: 'Invented clause not in document.', is_standard: true },
    ],
  }];
  const clauses = mergeClauses(results, chunks);
  assert.deepEqual(clauses.map((c) => c.clause_title), ['1. Services', '2. Liability', '3. Termination']);
  assert.equal(clauses[1].extractive_fallback, true);
  assert.ok(clauses[1].plain_english.includes('uncapped'));
  assert.ok(!clauses.some((c) => c.clause_title.includes('Governing')));
});

test('summary assembly from points never falls back to placeholder', () => {
  const chunks = [chunk(0, '1. Services', 'text'), chunk(1, '2. Fees', 'text')];
  const summary = assembleSummary({
    points: ['Northbridge hires Helix for cloud services for 36 months.', 'Fees are USD 18,500 per month.'],
    risks: [{ severity: 'high', title: 'Uncapped indemnity' }],
    clauses: [{ clause_title: '1. Services' }, { clause_title: '2. Fees' }],
    chunks,
  });
  assert.ok(summary.includes('Northbridge'));
  assert.ok(summary.includes('all 2 indexed sections'));
  assert.ok(summary.includes('Uncapped indemnity'));
  assert.ok(!summary.includes('could not be generated'));
});

test('summary points dedupe in group order', () => {
  const results: MapResult[] = [
    { group_index: 1, chunk_ids: [], summary_points: ['B point', 'A point'], risks: [], clauses: [], key_dates: [] },
    { group_index: 0, chunk_ids: [], summary_points: ['A point'], risks: [], clauses: [], key_dates: [] },
  ];
  assert.deepEqual(collectSummaryPoints(results), ['A point', 'B point']);
});

test('coverage complete only when all chunks reviewed and no failed groups', () => {
  const chunks = [chunk(0, '1. A', 't'), chunk(1, '2. B', 't')];
  const full = computeFullCoverage({ chunks, groupsTotal: 1, completedChunkIds: ['chunk-0', 'chunk-1'], failedGroups: 0 });
  assert.equal(full.coverage_complete, true);
  assert.ok(full.coverage_note.includes('all 2 sections'));
  const partial = computeFullCoverage({ chunks, groupsTotal: 2, completedChunkIds: ['chunk-0'], failedGroups: 1 });
  assert.equal(partial.coverage_complete, false);
  assert.ok(partial.coverage_note.includes('1 of 2'));
});
