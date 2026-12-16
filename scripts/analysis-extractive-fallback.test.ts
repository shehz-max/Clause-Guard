import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { groupChunks, mergeRisks, mergeClauses } from '../src/lib/analysis/map-reduce.ts';
import { extractiveRisks, extractiveGroupResult } from '../src/lib/analysis/extractive.ts';

const chunk = (i: number, title: string, text: string) => ({
  id: `chunk-${i}`,
  content: text,
  clause_title: title,
  page_number: i + 1,
  chunk_index: i,
});

const hardChunks = [
  chunk(0, '12. Liability', '12. Liability. Nothing in this Agreement limits either party\'s liability for fraud. The Provider\'s liability shall be unlimited in respect of data breaches. Each party shall indemnify the other against all losses arising from its negligence.'),
  chunk(1, '19. Term and Renewal', '19. Term and Renewal. This Agreement shall automatically renew for successive twelve month periods unless either party gives sixty days notice. The Provider may increase the Fees once per year on forty-five days notice.'),
  chunk(2, '20. Termination', '20. Termination. The Customer may terminate this Agreement for convenience on ninety days written notice. An early termination fee applies if termination occurs in the first year.'),
  chunk(3, '5. Services', '5. Services. The Provider shall provide the hosted platform during business hours and respond to support tickets within one business day.'),
];

test('extractive fallback flags real exposures with exact quotes, never 0 risks', () => {
  const groups = groupChunks(hardChunks);
  const results = groups.map((g) => extractiveGroupResult(g));
  const risks = mergeRisks(results);
  assert.ok(risks.length >= 4, `expected >=4 extractive risks, got ${risks.length}`);
  const titles = risks.map((r) => r.title);
  assert.ok(titles.includes('Uncapped or unlimited liability'));
  assert.ok(titles.includes('Auto-renewal'));
  assert.ok(titles.includes('Termination for convenience'));
  for (const risk of risks) {
    assert.ok(risk.source_quote.length >= 25);
    assert.equal(risk.extractive_fallback, true);
    const source = hardChunks.map((c) => c.content.replace(/\s+/g, ' ')).join(' ');
    assert.ok(source.includes(risk.source_quote.replace(/\.\.\.$/, '')), `quote not in source: ${risk.source_quote}`);
  }
});

test('extractive group result keeps summary points and clause backfill coverage', () => {
  const groups = groupChunks(hardChunks);
  const results = groups.map((g) => extractiveGroupResult(g));
  assert.ok(results.flatMap((r) => r.summary_points).length >= 4);
  const clauses = mergeClauses(results, hardChunks);
  assert.equal(clauses.length, 4);
  assert.ok(clauses.every((c) => c.plain_english.length > 0));
});

test('benign section produces no invented extractive risk', () => {
  const groups = groupChunks([hardChunks[3]]);
  assert.deepEqual(extractiveRisks(groups[0]), []);
});

test('analysis generation routes Gemini-primary sequential, Groq fallback, extractive retained', () => {
  const analyzer = readFileSync(new URL('../src/lib/analysis/group-analyzer.ts', import.meta.url), 'utf8');
  assert.ok(analyzer.indexOf('generateGeminiText') < analyzer.indexOf('generateText({'));
  const gemini = readFileSync(new URL('../src/lib/gemini.ts', import.meta.url), 'utf8');
  assert.ok(gemini.includes("GENERATION_MODEL = 'gemini-3.5-flash-lite'"));
  assert.ok(!gemini.includes('gemini-1.5-flash\','));
  const pipeline = readFileSync(new URL('../src/lib/analysis/pipeline.ts', import.meta.url), 'utf8');
  assert.ok(pipeline.includes("const preferred = 'gemini' as const;"));
  assert.ok(!pipeline.includes('group.index % 2'));
  assert.ok(!pipeline.includes('MIN_CALL_GAP_MS'));
  assert.ok(pipeline.includes('extractiveGroupResult(group)'));
  assert.ok(!pipeline.includes('risks: [],\n              clauses: [],'));
});
