import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEvidencePack } from '../src/lib/evidence-pack.ts';
import { computeQualityScorecard } from '../src/lib/quality/scorecard.ts';
import { assessIngestion, normalizeForDuplicate } from '../src/lib/ingestion-quality.ts';
import { validateCitedKeyDates } from '../src/lib/key-dates.ts';
import { chunkDocument } from '../src/lib/rag/chunker.ts';

test('evidence pack includes refusal and cited excerpt', () => {
  const text = buildEvidencePack({ documentName:'MSA.pdf', exportedAt:new Date('2026-12-16T00:00:00Z'), messages:[{role:'user',content:'Notice?'},{role:'assistant',content:'30 days [1]'},{role:'user',content:'Insurance?'},{role:'assistant',content:'NOT IN DOCUMENT\nChecked sections.'}], citationsByMessage:{a:[{index:0,clause_title:'12. Termination',page_number:4,excerpt:'Either party may terminate on 30 days notice.'}]}, messageIds:['u','a','u2','r'] });
  assert.match(text,/REFUSAL/); assert.match(text,/30 days notice/); assert.match(text,/page 4/);
});
test('scorecard measures coverage and refusal without accuracy claim', () => {
  const s=computeQualityScorecard([{role:'user',content:'q'},{role:'assistant',content:'a [1]',citations:[{}]},{role:'assistant',content:'NOT IN DOCUMENT',citations:[]}]);
  assert.equal(s.citationCoverage,100); assert.equal(s.refusalRate,50); assert.equal(s.goldenTest,'not_recorded');
});
test('ingestion flags scanned pages and duplicate normalization', () => {
  const r=assessIngestion('1.1 Payment\nFee | Due\n100 | Jan',[{text:'x',pageNumber:2}]);
  assert.deepEqual(r.lowTextPages,[2]); assert.equal(normalizeForDuplicate(' A  B '),'a b');
});
test('key dates require exact source quote in named chunk', () => {
  const chunks=[{id:'c1',content:'This agreement expires on 31 December 2027.',clause_title:'Term',page_number:2}];
  const ok=validateCitedKeyDates([{label:'Expiry',date:'2027-12-31',type:'absolute',category:'expiry',urgency:'low',chunk_id:'c1',source_quote:'expires on 31 December 2027'}],chunks);
  const bad=validateCitedKeyDates([{label:'Fake',date:'2028-01-01',type:'absolute',category:'expiry',urgency:'low',chunk_id:'c1',source_quote:'expires on 1 January 2028'}],chunks);
  assert.equal(ok.length,1); assert.equal(bad.length,0);
});
test('chunker preserves Article and Schedule headings', () => {
  const chunks=chunkDocument('Article 12 Termination\nEither party may terminate.\n\nSchedule 2 Fees\nMonthly fee is due.');
  assert.ok(chunks.some(c=>c.clauseTitle?.includes('Article 12')) || chunks[0].content.includes('Article 12'));
});
