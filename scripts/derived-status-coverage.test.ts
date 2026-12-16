import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  deriveContractStatus,
  coverageNote,
} from '../src/lib/contract-status.ts';

/**
 * Live defect: one contract showed "Reviewed 31 of 31 sections",
 * "4 groups failed" and "Processing" simultaneously. Fixture mirrors
 * it: 31 sections in 8 groups, groups 1/3/5/7 failed into extractive
 * fallback (12 sections), 19 sections detailed-reviewed, phase
 * complete, but documents.status still 'processing' (lost write).
 */
function liveMetadata(overrides: Record<string, any> = {}) {
  const sizes = [5, 3, 5, 3, 5, 3, 4, 3]; // sums to 31
  let next = 0;
  const results = sizes.map((size, group_index) => ({
    group_index,
    chunk_ids: Array.from({ length: size }, () => `chunk-${next++}`),
    provisional: false,
  }));
  return {
    state: {
      phase: 'complete',
      groups_total: 8,
      failed_groups: [1, 3, 5, 7],
      last_error: '429 rate limit',
      results,
    },
    progress: {
      phase: 'complete',
      groups_done: 8,
      groups_total: 8,
      chunks_reviewed: 31,
      chunks_total: 31,
      percent: 100,
    },
    chunks_total: 31,
    coverage: {
      total_chunks: 31,
      chunks_reviewed: 31,
      groups_total: 8,
      groups_completed: 4,
      groups_failed: 4,
      coverage_complete: false,
      coverage_note:
        'Reviewed 31 of 31 sections. 4 section groups could not be analyzed after retries; use Retry analysis or Ask to check those clauses.',
    },
    coverage_complete: false,
    coverage_note:
      'Reviewed 31 of 31 sections. 4 section groups could not be analyzed after retries; use Retry analysis or Ask to check those clauses.',
    failed_steps: ['group_1', 'group_3', 'group_5', 'group_7'],
    degraded: true,
    degraded_groups: [1, 3, 5, 7],
    last_error: '429 rate limit',
    ...overrides,
  };
}

test('live case: terminal-degraded is Partial, never Processing', () => {
  const d = deriveContractStatus({
    documentStatus: 'processing',
    metadata: liveMetadata(),
  });
  assert.equal(d.status, 'partial');
  assert.equal(d.label, 'Partial');
  assert.equal(d.terminal, true);
  assert.equal(d.degraded, true);
  assert.equal(d.phase, 'complete');
  assert.deepEqual(d.failedGroups, [1, 3, 5, 7]);
  assert.equal(d.lastError, '429 rate limit');
});

test('live case: coverage wording splits detailed vs fallback, never 31/31', () => {
  const d = deriveContractStatus({
    documentStatus: 'analyzed',
    metadata: liveMetadata(),
  });
  assert.equal(d.status, 'partial');
  assert.equal(d.coverage.totalSections, 31);
  assert.equal(d.coverage.detailedSections, 19);
  assert.equal(d.coverage.fallbackSections, 12);
  assert.equal(d.coverage.groupsFailed, 4);
  assert.match(d.coverage.note!, /Detailed review: 19 of 31 sections/);
  assert.match(d.coverage.note!, /12 sections in 4 failed groups only have extractive fallback/);
  assert.doesNotMatch(d.coverage.note!, /Reviewed 31 of 31/);
  assert.equal(coverageNote(liveMetadata()), d.coverage.note);
});

test('clean complete review is Ready and keeps its stored note', () => {
  const metadata = liveMetadata({
    degraded: false,
    degraded_groups: [],
    failed_steps: [],
    coverage_complete: true,
    coverage_note: 'Reviewed all 31 sections of this contract, section by section.',
    last_error: null,
  });
  metadata.state.failed_groups = [];
  metadata.coverage.groups_failed = 0;
  metadata.coverage.coverage_complete = true;
  const d = deriveContractStatus({ documentStatus: 'processing', metadata });
  assert.equal(d.status, 'ready');
  assert.equal(d.degraded, false);
  assert.match(d.coverage.note!, /Reviewed all 31 sections/);
});

test('in-flight with failed groups stays Processing, wording already split', () => {
  const metadata = liveMetadata({ coverage_complete: false });
  metadata.state.phase = 'mapping';
  metadata.progress.phase = 'mapping';
  // Groups 6/7 not finished: only provisional preview so far.
  metadata.state.results = metadata.state.results.map((r: any) =>
    r.group_index >= 6 ? { ...r, provisional: true } : r,
  );
  const d = deriveContractStatus({ documentStatus: 'processing', metadata });
  assert.equal(d.status, 'processing');
  assert.equal(d.terminal, false);
  assert.equal(d.degraded, true);
  assert.deepEqual(d.failedGroups, [1, 3, 5, 7]);
  // Detailed = groups 0,2,4 (5+5+5); fallback = 1,3,5 (3+3+3);
  // preview = 6,7 (4+3) and counts as neither.
  assert.equal(d.coverage.detailedSections, 15);
  assert.equal(d.coverage.fallbackSections, 9);
  assert.equal(d.coverage.previewSections, 7);
  assert.match(d.coverage.progressNote!, /Detailed review so far: 15 of 31 sections/);
  assert.match(d.coverage.progressNote!, /extractive fallback/);
  assert.doesNotMatch(d.coverage.progressNote!, /Reviewed 31/);
});

test('explicit failure is Needs attention even with a degraded analysis', () => {
  const d = deriveContractStatus({
    documentStatus: 'error',
    errorMessage: 'Indexing incomplete',
    metadata: liveMetadata(),
  });
  assert.equal(d.status, 'needs_attention');
  assert.equal(d.terminal, true);
});

test('slim dashboard metadata derives the same status', () => {
  // Dashboard selects only these JSON paths, no state.results.
  const slim = {
    degraded: true,
    degraded_groups: [1, 3, 5, 7],
    coverage_complete: false,
    phase: 'complete',
  };
  assert.equal(
    deriveContractStatus({ documentStatus: 'processing', metadata: slim }).status,
    'partial',
  );
  assert.equal(
    deriveContractStatus({
      documentStatus: 'analyzed',
      metadata: { degraded: false, degraded_groups: [], coverage_complete: false, phase: 'complete' },
    }).status,
    'partial',
  );
  assert.equal(
    deriveContractStatus({
      documentStatus: 'processing',
      metadata: { degraded: true, degraded_groups: [1], coverage_complete: false, phase: 'mapping' },
    }).status,
    'processing',
  );
  // No analysis row yet: documents.status alone.
  assert.equal(deriveContractStatus({ documentStatus: 'analyzed' }).status, 'ready');
  assert.equal(deriveContractStatus({ documentStatus: 'indexing' }).status, 'processing');
  assert.equal(deriveContractStatus({ documentStatus: 'failed' }).status, 'needs_attention');
});

test('failed groups without per-section data: group wording, no fake total', () => {
  const metadata = liveMetadata();
  delete metadata.state.results;
  const d = deriveContractStatus({ documentStatus: 'analyzed', metadata });
  assert.equal(d.coverage.detailedSections, null);
  assert.match(d.coverage.note!, /4 of 8 section groups could not be analyzed/);
  assert.match(d.coverage.note!, /extractive fallback/);
  assert.doesNotMatch(d.coverage.note!, /Reviewed 31 of 31/);
});

test('reduce-step degradation alone is Partial, stored full note not repeated', () => {
  const metadata = liveMetadata({
    degraded: true,
    degraded_groups: [],
    failed_steps: ['reduce_summary'],
    coverage_complete: true,
    coverage_note: 'Reviewed all 31 sections of this contract, section by section.',
  });
  metadata.state.failed_groups = [];
  metadata.coverage.groups_failed = 0;
  const d = deriveContractStatus({ documentStatus: 'analyzed', metadata });
  assert.equal(d.status, 'partial');
  assert.doesNotMatch(d.coverage.note!, /^Reviewed all 31/);
  assert.match(d.coverage.note!, /partial/);
});

test('all surfaces consume the one helper; status API exposes the fields', () => {
  const read = (path: string) => readFileSync(path, 'utf8');
  for (const path of [
    'src/app/(dashboard)/dashboard/page.tsx',
    'src/app/(dashboard)/contract/[id]/page.tsx',
    'src/app/(dashboard)/contract/[id]/tabs.tsx',
    'src/app/api/contract/status/route.ts',
    'src/components/analysis/summary-panel.tsx',
  ]) {
    assert.match(read(path), /deriveContractStatus/, path);
    assert.match(read(path), /contract-status/, path);
  }
  assert.match(read('src/components/analysis/export-button.tsx'), /coverageNote\(analysis\.metadata\)/);

  const status = read('src/app/api/contract/status/route.ts');
  for (const field of ['derived_status', 'phase:', 'failed_groups', 'degraded:', 'last_error']) {
    assert.match(status, new RegExp(field), field);
  }

  const tabs = read('src/app/(dashboard)/contract/[id]/tabs.tsx');
  assert.doesNotMatch(tabs, /Reviewed \$\{progressInfo\.chunks_reviewed\}/);
  assert.match(tabs, /derived_status/);
});
