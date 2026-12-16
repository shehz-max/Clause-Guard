import test from 'node:test';
import assert from 'node:assert/strict';
import { chunkDocument } from '../src/lib/rag/chunker.ts';
import { validateAnswerCitations } from '../src/lib/rag/citations.ts';
import { stripMarkdown, plural } from '../src/lib/text/markdown.ts';
import { validateCitedKeyDates } from '../src/lib/key-dates.ts';
import { computeQualityScorecard } from '../src/lib/quality/scorecard.ts';

test('chunker does not pack distinct titled clauses under one citation title', () => {
  const text = `Section 1 Termination\nEither party may terminate with thirty days written notice to the other party.\n\nSection 2 Confidentiality\nEach party must keep confidential information secret for two years after disclosure.`;
  const chunks = chunkDocument(text, { targetTokens: 600 });
  assert.equal(chunks.length, 2);
  assert.match(chunks[0].clauseTitle || '', /Termination/);
  assert.match(chunks[1].clauseTitle || '', /Confidentiality/);
});

test('citation gate rejects phantom markers and uncited factual sentences', () => {
  assert.equal(validateAnswerCitations('The notice period is 30 days [1].', 1).valid, true);
  const phantom = validateAnswerCitations('The notice period is 30 days [9].', 1);
  assert.equal(phantom.valid, false);
  assert.deepEqual(phantom.invalidNumbers, [9]);
  const salvaged = validateAnswerCitations('This clause is unenforceable under local law and should be renegotiated immediately [1]. The governing law is Delaware law.', 1);
  assert.equal(salvaged.valid, true);
  assert.ok(!salvaged.text.includes('Delaware')); // uncited claim dropped, never shown
});

test('markdown stripping removes presentation but keeps citations', () => {
  const out = stripMarkdown('## Termination\n- **Notice:** 30 days [1]\n> `written` notice');
  assert.doesNotMatch(out, /\*\*|##|`/);
  assert.match(out, /\[1\]/);
  assert.equal(plural(1, 'item'), '1 item');
  assert.equal(plural(2, 'item'), '2 items');
});

test('key dates require the stated date in the cited quote and dedupe', () => {
  const chunks = [{ id: 'c1', content: 'Either party may terminate with 30 days written notice. This agreement expires on 1 January 2027.', clause_title: 'Termination', page_number: 1 }];
  const raw = [
    { label: 'Notice', date: '30 days after notice', type: 'relative', category: 'notice', urgency: 'high', chunk_id: 'c1', source_quote: 'terminate with 30 days written notice' },
    { label: 'Notice', date: '30 days after notice', type: 'relative', category: 'notice', urgency: 'high', chunk_id: 'c1', source_quote: 'terminate with 30 days written notice' },
    { label: 'Expiry', date: '2028-01-01', type: 'absolute', category: 'expiry', urgency: 'low', chunk_id: 'c1', source_quote: 'expires on 1 January 2027' },
    { label: 'Expiry', date: '2027-01-01', type: 'absolute', category: 'expiry', urgency: 'low', chunk_id: 'c1', source_quote: 'expires on 1 January 2027' },
  ];
  const out = validateCitedKeyDates(raw, chunks);
  assert.equal(out.length, 2);
  assert.equal(out[0].urgency, 'medium');
});

test('scorecard does not count retrieval failures as refusals', () => {
  const card = computeQualityScorecard([
    { role: 'user', content: 'q1' },
    { role: 'assistant', content: 'NOT IN DOCUMENT', citations: [{ citation_number: 1 }] },
    { role: 'user', content: 'q2' },
    { role: 'assistant', content: 'I could not search this contract just now' },
    { role: 'user', content: 'q3' },
    { role: 'assistant', content: '30 days [1].', citations: [{ citation_number: 1 }] },
  ]);
  assert.equal(card.refusals, 1);
  assert.equal(card.failures, 1);
  assert.equal(card.citedAnswers, 1);
  assert.equal(card.citationCoverage, 50);
});
