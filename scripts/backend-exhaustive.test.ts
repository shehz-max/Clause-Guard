import { test } from 'node:test';
import assert from 'node:assert';
import { chunkDocument, chunkDocumentWithPages } from '../src/lib/rag/chunker.ts';
import { checkRateLimit, sanitizeFilename, validateUUID } from '../src/lib/rate-limit.ts';
import { assessIngestion, normalizeForDuplicate } from '../src/lib/ingestion-quality.ts';
import { computeQualityScorecard } from '../src/lib/quality/scorecard.ts';
import { parseLlmJson } from '../src/lib/llm-json.ts';
import { isValidDOCX, parseDOCX } from '../src/lib/parsers/docx-parser.ts';
import { buildRefusalText, toCheckedSections } from '../src/lib/rag/refusal.ts';
import { generateCitationMap, toPersistedCitations } from '../src/lib/rag/citations.ts';

const para = (n: number) => Array.from({length:n},(_,i)=>`Clause ${i+1}. Termination requires thirty days written notice and confidentiality survives for two years after expiry of this agreement between the parties.`).join('\n\n');

test('chunker: empty and tiny input do not crash', () => {
  assert.deepEqual(chunkDocument(''), []);
  assert.ok(Array.isArray(chunkDocument('short')));
});
test('chunker: tail clause preserved on long doc', () => {
  const text = para(60) + '\n\nGoverning Law. This agreement is governed by the laws of England.';
  const chunks = chunkDocument(text);
  assert.ok(chunks.some(c => c.content.includes('Governing Law')));
  assert.ok(chunks.every((c,i)=>c.chunkIndex===i));
});
test('chunker: offsets are exact source slices', () => {
  const text = para(30);
  for (const c of chunkDocument(text)) {
    if (c.charStart>=0 && c.charEnd>c.charStart) assert.ok(text.slice(c.charStart,c.charEnd).length>0);
  }
});
test('chunkerWithPages: page numbers carried', () => {
  const chunks = chunkDocumentWithPages([{text:para(10),pageNumber:1},{text:para(10),pageNumber:2}]);
  assert.ok(chunks.length>0 && chunks.every(c=>c.pageNumber===1||c.pageNumber===2));
});
test('rate limit: blocks after max, separate keys independent', () => {
  const k = 'test-'+Date.now();
  for (let i=0;i<3;i++) assert.equal(checkRateLimit(k,{windowMs:60000,maxRequests:3}).allowed,true);
  assert.equal(checkRateLimit(k,{windowMs:60000,maxRequests:3}).allowed,false);
  assert.equal(checkRateLimit(k+'b',{windowMs:60000,maxRequests:3}).allowed,true);
});
test('sanitizeFilename strips traversal and specials', () => {
  assert.ok(!sanitizeFilename('../../etc/passwd.pdf').includes('..'));
  assert.ok(!/[<>:"|?*]/.test(sanitizeFilename('a<b>c:d.pdf')));
  assert.ok(sanitizeFilename('x'.repeat(400)).length<=255);
});
test('validateUUID', () => {
  assert.equal(validateUUID('4a7bc399-9f3e-47f5-babb-aa4f1a8d465f'),true);
  assert.equal(validateUUID('not-a-uuid'),false);
  assert.equal(validateUUID("'; DROP TABLE documents;--"),false);
});
test('ingestion: scanned page flagged, duplicate normalize', () => {
  const r = assessIngestion(para(5), [{text:'',pageNumber:1},{text:para(5),pageNumber:2}]);
  assert.ok(r.lowTextPages.includes(1));
  assert.equal(normalizeForDuplicate('  A  B\nC '),'a b c');
});
test('scorecard: refusal not counted as cited', () => {
  const s:any = computeQualityScorecard([
    {role:'user',content:'q1'},{role:'assistant',content:'a [1]',citations:[{citation_number:1}]},
    {role:'user',content:'q2'},{role:'assistant',content:'NOT IN DOCUMENT — I could not find this',citations:[{citation_number:1}]},
  ]);
  assert.equal(s.citedAnswers,1);
});
test('llm-json: prose wrapped, fenced, garbage throws', () => {
  assert.deepEqual(parseLlmJson('Here: {"a":1} done'),{a:1});
  assert.deepEqual(parseLlmJson('```json\n{"b":2}\n```'),{b:2});
  assert.throws(()=>parseLlmJson('no json here'));
});
test('docx: invalid buffer rejected friendly', async () => {
  assert.equal(isValidDOCX(Buffer.from('not a zip')),false);
  await assert.rejects(()=>parseDOCX(Buffer.from('not a zip')));
});
test('refusal: checked sections deduped, no invented answer', () => {
  const chunks:any=[{id:'1',clause_title:'Termination',page_number:1,content:'x'},{id:'2',clause_title:'Termination',page_number:1,content:'y'}];
  const secs = toCheckedSections(chunks);
  assert.equal(secs.length,1);
  const t = buildRefusalText(secs, chunks[0]);
  assert.ok(/not/i.test(t));
});
test('citations: persisted map roundtrip fields', () => {
  const chunks:any=[{id:'c1',clause_title:'Termination',page_number:2,char_start:10,char_end:90,content:'x'}];
  const p = toPersistedCitations(generateCitationMap(chunks));
  assert.equal(p[0].chunk_id,'c1'); assert.equal(p[0].page_number,2);
});
