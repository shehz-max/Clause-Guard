import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parsePDF, isValidPDF, PDF_UNREADABLE_MESSAGE } from '../src/lib/parsers/pdf-parser.ts';

test('parses Sample_Contract.pdf from a pooled Buffer (bad XRef regression)', async () => {
  const buf = readFileSync(new URL('../Sample_Contract.pdf', import.meta.url));
  const parsed = await parsePDF(buf);
  assert.equal(parsed.pageCount, 1);
  assert.match(parsed.text, /NON-DISCLOSURE AGREEMENT/);
  assert.match(parsed.text, /unlimited liability/i);
  assert.match(parsed.pages[0].text, /Termination/);
});

test('tolerates leading junk before %PDF header', async () => {
  const buf = readFileSync(new URL('../Sample_Contract.pdf', import.meta.url));
  const junked = Buffer.concat([Buffer.from('junk-prefix\n'), buf]);
  assert.equal(isValidPDF(junked), true);
  const parsed = await parsePDF(junked);
  assert.match(parsed.text, /NON-DISCLOSURE AGREEMENT/);
});

test('corrupt PDF gives friendly error, never raw parser text', async () => {
  await assert.rejects(
    () => parsePDF(Buffer.from('%PDF-1.3\nnot a real pdf at all')),
    (err: Error) => err.message === PDF_UNREADABLE_MESSAGE && !/xref/i.test(err.message),
  );
});
