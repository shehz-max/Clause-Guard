import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildEvidence, verifyGroupFindings } from '../src/lib/analysis/evidence.ts';
import { extractiveRisks } from '../src/lib/analysis/extractive.ts';
import { assembleSummary, groupChunks } from '../src/lib/analysis/map-reduce.ts';

const chunks = [
  { id: 'c1', clause_title: '17. Liability', page_number: 9, chunk_index: 0,
    content: 'The aggregate liability of either party shall not exceed the greater of twelve months charges or USD 500,000. Nothing in this clause limits liability for death or personal injury caused by negligence.' },
  { id: 'c2', clause_title: '20. Termination', page_number: 10, chunk_index: 1,
    content: 'Either party may terminate this agreement for convenience on ninety days written notice to the other party.' },
];

test('evidence IDs materialize exact quotes; unverifiable findings dropped', () => {
  const [group] = groupChunks(chunks as any);
  const evidence = buildEvidence(group);
  assert.ok(evidence.length >= 3);
  const term = evidence.find((e) => e.quote.includes('ninety days'))!;
  const out = verifyGroupFindings({
    summary_points: ['MSA with termination rights.'],
    risks: [
      { severity: 'medium', title: 'Termination for convenience', description: 'x', recommendation: 'y', risk_type: 'TERMINATION', evidence_ids: [term.id] },
      { severity: 'high', title: 'Invented risk', description: 'x', recommendation: 'y', risk_type: 'GENERAL', evidence_ids: ['E999'] },
      { severity: 'high', title: 'Fake quote risk', description: 'x', recommendation: 'y', risk_type: 'GENERAL', source_quote: 'this sentence is not in the contract at all' },
    ],
    clauses: [
      { clause_title: '20. Termination', plain_english: 'Either side can exit with notice.', is_standard: false, legal_summary: 'Exit right.', key_terms: ['notice'] },
      { clause_title: '99. Nonexistent', plain_english: 'Invented.', is_standard: true, legal_summary: 'x', key_terms: [] },
    ],
    key_dates: [
      { label: 'Termination notice', date: '90 days written notice', type: 'relative', category: 'notice', evidence_ids: [term.id] },
    ],
  }, group, evidence);
  assert.equal(out.risks.length, 1);
  assert.equal(out.risks[0].source_quote, term.quote);
  assert.equal(out.risks[0].clause_title, '20. Termination');
  assert.equal(out.risks[0].verified, true);
  assert.equal(out.clauses.length, 1);
  assert.equal(out.key_dates.length, 1);
  assert.equal(out.key_dates[0].chunk_id, 'c2');
  assert.equal(out.dropped, 3);
});

test('extractive: capped liability carve-out is not uncapped (live false positive)', () => {
  const [group] = groupChunks(chunks as any);
  const risks = extractiveRisks(group);
  assert.ok(!risks.some((r) => r.title.startsWith('Uncapped')), JSON.stringify(risks.map((r) => r.title)));
  assert.ok(risks.some((r) => r.title === 'Termination for convenience'));
});

test('assembleSummary never leads with raw extractive section quotes', () => {
  const summary = assembleSummary({
    points: ['Section "17. Liability": The aggregate liability shall not exceed...'],
    risks: [], clauses: [], chunks: chunks as any,
  });
  assert.ok(!summary.startsWith('Section "'));
  assert.match(summary, /review covered all 2 indexed sections/);
});

test('pipeline: pagination, parallel routing, retry-failed-only, degraded label', () => {
  const pipeline = readFileSync('src/lib/analysis/pipeline.ts', 'utf8');
  assert.match(pipeline, /\.range\(from, from \+ 999\)/);
  assert.match(pipeline, /analyzeGroup\(group, group\.index % 2 === 0 \? 'gemini' : 'groq', signal\)/);
  assert.match(pipeline, /retryFailedOnly/);
  assert.match(pipeline, /degraded: state\.failed_groups\.length > 0/);
  const analyzer = readFileSync('src/lib/analysis/group-analyzer.ts', 'utf8');
  assert.match(analyzer, /evidence_ids/);
  assert.match(analyzer, /split after parse failure/);
  const page = readFileSync('src/app/(dashboard)/contract/[id]/page.tsx', 'utf8');
  assert.ok(!page.includes(".select(`*, analyses"));
  assert.match(page, /\.range\(from, from \+ 999\)/);
});
