import test from 'node:test';
import assert from 'node:assert/strict';
import { buildExtractiveCitedAnswer } from '../src/lib/rag/extractive-answer.ts';
import { mergeRisks } from '../src/lib/analysis/map-reduce.ts';
import { extractiveRisks } from '../src/lib/analysis/extractive.ts';

const chunk = (id: string, title: string, content: string, page = 8) => ({
  id,
  clause_title: title,
  content,
  page_number: page,
  chunk_index: 0,
  char_start: 0,
  char_end: content.length,
  similarity: 0.9,
} as any);

test('Ask rescue: liability cap or indemnity quotes screened clauses instead of false refusal', () => {
  const chunks = [
    chunk('indemnity', '16. Indemnities', '16.1 The Provider shall indemnify the Customer against third-party claims and losses arising from the Provider negligence. 16.2 The Customer shall indemnify the Provider against claims arising from Customer Data.'),
    chunk('liability', '17. Liability', '17.1 The aggregate liability of either party shall not exceed twelve months Charges. 17.2 Nothing limits liability for fraud.', 9),
  ];
  const answer = buildExtractiveCitedAnswer('Is there a liability cap or indemnity clause?', chunks);
  assert.ok(answer);
  assert.match(answer.text, /^Yes\. The contract states:/);
  assert.match(answer.text, /shall indemnify/);
  assert.match(answer.text, /aggregate liability.*shall not exceed/);
  assert.deepEqual(answer.citedNumbers, [1, 2]);
});

test('Ask rescue: provider indemnity obligation in section 16', () => {
  const answer = buildExtractiveCitedAnswer(
    "What is the provider's indemnity obligation in section 16?",
    [chunk('indemnity', '16. Indemnities', 'The Provider shall indemnify the Customer against third-party claims, damages and losses arising from Provider negligence.')],
  );
  assert.ok(answer);
  assert.match(answer.text, /Provider shall indemnify the Customer/);
  assert.deepEqual(answer.citedNumbers, [1]);
});

test('Ask rescue: missing governing law still refuses; indemnity does not answer cap amount', () => {
  assert.equal(buildExtractiveCitedAnswer(
    'What is the governing law of this contract?',
    [chunk('general', '21. General', 'Each party shall comply with applicable laws and regulations when performing its obligations under this agreement.')],
  ), null);
  assert.equal(buildExtractiveCitedAnswer(
    'What is the liability cap amount?',
    [chunk('indemnity', '16. Indemnities', 'The Provider shall indemnify the Customer against third-party claims and losses arising from negligence.')],
  ), null);
});

test('risks: identical generic findings consolidate with occurrences; specific findings stay separate', () => {
  const generic = Array.from({ length: 7 }, (_, i) => ({
    group_index: i,
    chunk_ids: [`c${i}`],
    summary_points: [],
    clauses: [],
    key_dates: [],
    risks: [{
      title: 'Broad indemnity obligation',
      risk_type: 'INDEMNIFICATION',
      severity: 'high',
      description: 'An indemnity obligation appears in this section; check its scope and any cap.',
      recommendation: 'Narrow the indemnity and cap it.',
      clause_title: `${16 + i}. Indemnities`,
      chunk_id: `c${i}`,
      evidence_id: 'E1',
      source_quote: `Party ${i} shall indemnify the other party against losses.`,
      extractive_fallback: true,
    }],
  }));
  const specific = [{
    group_index: 9,
    chunk_ids: ['x'],
    summary_points: [],
    clauses: [],
    key_dates: [],
    risks: [{
      title: 'Broad indemnity obligation',
      risk_type: 'INDEMNIFICATION',
      severity: 'high',
      description: 'Schedule 4 indemnity covers regulatory fines without a financial limit.',
      recommendation: 'Exclude regulatory fines.',
      clause_title: 'Schedule 4',
      chunk_id: 'x',
      evidence_id: 'E9',
      source_quote: 'The indemnity includes regulatory fines without limit.',
    }],
  }];
  const risks = mergeRisks([...generic, ...specific] as any);
  assert.equal(risks.length, 2);
  const consolidated = risks.find((risk) => risk.occurrence_count === 7);
  assert.ok(consolidated);
  assert.equal(consolidated.occurrences.length, 7);
  assert.match(consolidated.description, /Found in 7 places/);
});

test('extractive risks: one generic pattern card per clause, not per sentence', () => {
  const risks = extractiveRisks({
    index: 0,
    chunkIds: ['c1'],
    chars: 300,
    units: [{
      chunkId: 'c1',
      clauseTitle: '16. Indemnities',
      pageNumber: 8,
      part: 1,
      parts: 1,
      text: 'The Provider shall indemnify the Customer against third-party claims. The Customer shall indemnify the Provider against data claims. Each indemnity survives termination of this agreement.',
    }],
  } as any);
  assert.equal(risks.filter((risk) => risk.title === 'Broad indemnity obligation').length, 1);
});
