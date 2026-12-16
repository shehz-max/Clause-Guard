import test from 'node:test';
import assert from 'node:assert/strict';
import { chunkDocument, chunkDocumentWithPages } from '../src/lib/rag/chunker.ts';
import { parseRetryDelayMs } from '../src/lib/gemini.ts';

// Regression: a 14-page contract with numbered sub-clauses exploded
// into 164 chunks (one per sub-clause plus heading-only chunks),
// blew the embedding provider's 100 texts/min free-tier quota
// mid-upload, and the user saw "Could not index this contract".
test('sub-clauses pack under their parent clause instead of one chunk each', () => {
  const parts: string[] = [];
  for (let clause = 1; clause <= 10; clause++) {
    parts.push(`${clause}. Clause number ${clause} heading`);
    for (let sub = 1; sub <= 6; sub++) {
      parts.push(`${clause}.${sub}  This sub-clause states an obligation with enough words to be realistic contract text for testing purposes here.`);
    }
  }
  const chunks = chunkDocument(parts.join('\n'), { targetTokens: 600, overlapTokens: 150, minChunkTokens: 100 });
  assert.ok(chunks.length <= 12, `expected <=12 chunks, got ${chunks.length}`);
  assert.ok(chunks.every((c) => c.content.trim().length > 60), 'no heading-only chunks');
  assert.match(chunks[0].clauseTitle || '', /^1\. Clause number 1/);
  assert.match(chunks[1].clauseTitle || '', /^2\. Clause number 2/);
});

test('distinct top-level clauses still never pack together', () => {
  const text = `20. Termination\n20.1  Either party may terminate with ninety days written notice to the other party.\n21. Consequences\n21.1  On termination each party shall return the other party confidential information promptly.`;
  const chunks = chunkDocument(text, { targetTokens: 600 });
  assert.equal(chunks.length, 2);
  assert.match(chunks[0].clauseTitle || '', /Termination/);
  assert.match(chunks[1].clauseTitle || '', /Consequences/);
});

test('schedule sub-clauses are titled by the schedule, not the same-numbered clause', () => {
  const text = `3. Implementation\n3.1  The timetable assumes data extracts are provided on the agreed dates in the plan.\nSchedule 3 — Data processing addendum\n3.1  The processor processes personal data only on documented instructions from the controller.\n3.2  Categories of data subjects are customers, employees and authorised users of the platform.`;
  const chunks = chunkDocument(text, { targetTokens: 600 });
  const schedule = chunks.find((c) => c.content.includes('processor processes'));
  assert.ok(schedule);
  assert.match(schedule.clauseTitle || '', /Schedule 3/);
});

test('chunks are attributed to the page they start on', () => {
  const pages = [
    { text: '1. First clause\n1.1  Alpha obligation text that is long enough to form a chunk on page one here.', pageNumber: 1 },
    { text: '2. Second clause\n2.1  Beta obligation text that is long enough to form a chunk on page two here.', pageNumber: 2 },
  ];
  const chunks = chunkDocumentWithPages(pages, { targetTokens: 600 });
  assert.equal(chunks.length, 2);
  assert.equal(chunks[0].pageNumber, 1);
  assert.equal(chunks[1].pageNumber, 2);
});

test('provider retryDelay is parsed from quota errors', () => {
  assert.equal(parseRetryDelayMs('429 RESOURCE_EXHAUSTED {"retryDelay":"57s"}'), 57000);
  assert.equal(parseRetryDelayMs('Quota exceeded. Please retry in 12.5s.'), 12500);
  assert.equal(parseRetryDelayMs('some other error'), null);
});
