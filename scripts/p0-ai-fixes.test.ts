// P0 AI-fix regression tests. Run: npm test
// (Node's built-in runner + type stripping; no new dependencies.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chunkDocument, chunkDocumentWithPages } from '../src/lib/rag/chunker.ts';
import { toPersistedCitations, generateCitationMap } from '../src/lib/rag/citations.ts';
import { buildRefusalText, toCheckedSections } from '../src/lib/rag/refusal.ts';
import { computeAnalysisCoverage, stripConfidence, ANALYSIS_LIMITS } from '../src/lib/analysis/coverage.ts';

const para = (words: number, seed: string) =>
  Array.from({ length: words }, (_, i) => `${seed}${i}`).join(' ');

test('chunker keeps a short governing-law / signature tail', () => {
  const body = `1. Services\n${para(900, 'service')}\n\n2. Payment\n${para(900, 'payment')}`;
  const tail = `\n\n9. Governing Law\nThis agreement is governed by the laws of England. Signed: A. Example.`;
  const chunks = chunkDocument(body + tail);
  const all = chunks.map((c) => c.content).join('\n');
  assert.ok(all.includes('Governing Law'), 'tail heading present');
  assert.ok(all.includes('Signed: A. Example.'), 'signature tail present');
});

test('chunker keeps a lone short document instead of dropping it', () => {
  const chunks = chunkDocument('1. Term\nThis agreement lasts twelve months.');
  assert.equal(chunks.length, 1);
  assert.ok(chunks[0].content.includes('twelve months'));
});

test('chunker splits a mega-section and keeps its clause title on every piece', () => {
  const mega = `7. Liability\n${Array.from({ length: 12 }, (_, i) => para(220, `liability${i}-`)).join('\n\n')}`;
  const chunks = chunkDocument(mega);
  assert.ok(chunks.length >= 4, `expected split, got ${chunks.length} chunk(s)`);
  for (const chunk of chunks) {
    assert.equal(chunk.clauseTitle, '7. Liability');
    assert.ok(chunk.content.length <= 2400 + 400, `chunk too large: ${chunk.content.length}`);
  }
  // No text lost: first and last words survive.
  assert.ok(chunks[0].content.includes('liability0-0'));
  assert.ok(chunks[chunks.length - 1].content.includes('liability11-219'));
});

test('chunker offsets point at the real source text', () => {
  const text = `Preamble text here.\n\n1. Services\n${para(800, 'alpha')}\n\n2. Term\n${para(800, 'beta')}\n\n3. Notices\nEmail notices are valid.`;
  for (const chunk of chunkDocument(text)) {
    assert.equal(text.slice(chunk.charStart, chunk.charEnd), chunk.content);
    assert.ok(chunk.charStart >= 0 && chunk.charEnd <= text.length);
  }
});

test('chunker returns no chunks for empty text and indexes sequentially', () => {
  assert.deepEqual(chunkDocument('   \n\n  '), []);
  const chunks = chunkDocument(`1. A\n${para(2000, 'x')}`);
  assert.deepEqual(chunks.map((c) => c.chunkIndex), chunks.map((_, i) => i));
});

test('chunkDocumentWithPages attributes chunks to their start page', () => {
  const chunks = chunkDocumentWithPages([
    { text: `1. Services\n${para(900, 'one')}`, pageNumber: 1 },
    { text: `2. Governing Law\nLaws of England apply. Signed.`, pageNumber: 2 },
  ]);
  const tail = chunks.find((c) => c.content.includes('Governing Law'));
  assert.ok(tail, 'page-2 tail kept');
  assert.ok(tail.pageNumber === 1 || tail.pageNumber === 2);
  assert.equal(chunks[0].pageNumber, 1);
});

const fakeChunk = (over: Record<string, unknown> = {}) => ({
  id: 'chunk-1',
  content: 'text',
  chunk_index: 0,
  clause_title: '7. Liability',
  page_number: 3,
  char_start: 10,
  char_end: 90,
  semantic_rank: 1,
  keyword_rank: 1,
  rrf_score: 0.5,
  ...over,
}) as any;

test('persisted citations carry chunk id, page and title per citation number', () => {
  const map = generateCitationMap([
    fakeChunk(),
    fakeChunk({ id: 'chunk-2', clause_title: null, page_number: null }),
  ]);
  assert.deepEqual(toPersistedCitations(map), [
    { citation_number: 1, chunk_id: 'chunk-1', page_number: 3, clause_title: '7. Liability', char_start: 10, char_end: 90 },
    { citation_number: 2, chunk_id: 'chunk-2', page_number: null, clause_title: null, char_start: 10, char_end: 90 },
  ]);
});

test('refusal names checked sections and cites the closest clause', () => {
  const checked = toCheckedSections([
    fakeChunk(),
    fakeChunk({ id: 'c2', clause_title: '8. Termination', page_number: 4, chunk_index: 5 }),
    fakeChunk({ id: 'c3', clause_title: null, page_number: null, chunk_index: 9 }),
  ]);
  const text = buildRefusalText(checked, fakeChunk());
  assert.ok(text.startsWith('NOT IN DOCUMENT:'));
  assert.ok(text.includes('Sections checked: 7. Liability (page 3); 8. Termination (page 4); Untitled section 10.'));
  assert.ok(text.includes('nearest clause is 7. Liability (page 3) [1]'));
});

test('refusal with no retrieval match claims no checked sections', () => {
  const text = buildRefusalText([], null);
  assert.ok(text.includes('no section matched'));
  assert.ok(!text.includes('[1]'));
});

test('coverage is complete only when every step saw the whole contract', () => {
  const small = computeAnalysisCoverage({
    totalChunks: 4, titledChunks: 3, rawTextLength: 5000, joinedChunkChars: 4800,
  });
  assert.equal(small.coverage_complete, true);
  assert.ok(small.coverage_note.includes('all 4 sections'));

  const large = computeAnalysisCoverage({
    totalChunks: 40, titledChunks: 32, rawTextLength: 90000, joinedChunkChars: 88000,
  });
  assert.equal(large.coverage_complete, false);
  assert.equal(large.risk_chunks_reviewed, ANALYSIS_LIMITS.riskChunks);
  assert.equal(large.clause_chunks_reviewed, ANALYSIS_LIMITS.clauseChunks);
  assert.equal(large.summary_chars_reviewed, ANALYSIS_LIMITS.summaryChars);
  assert.ok(large.coverage_note.includes(`${ANALYSIS_LIMITS.riskChunks} of 40 sections selected across`));
  assert.ok(large.coverage_note.includes('Not every section was reviewed'));
});

test('stripConfidence removes confidence and keeps everything else', () => {
  assert.deepEqual(
    stripConfidence([{ title: 'Risk', confidence: 88 }, { title: 'Other' }]),
    [{ title: 'Risk' }, { title: 'Other' }],
  );
});
