import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { groupChunks, MAP_GROUP_MAX_CHARS } from '../src/lib/analysis/map-reduce.ts';
import { extractiveGroupResult, extractiveRisks } from '../src/lib/analysis/extractive.ts';

const chunk = (i: number, title: string, text: string) => ({
  id: `chunk-${i}`, content: text, clause_title: title, page_number: i + 1, chunk_index: i,
});

test('hard-contract size doc is a handful of groups, not 11 sequential calls', () => {
  // 31 chunks / ~36.5k chars = the 14-page hard test contract.
  const chunks = Array.from({ length: 31 }, (_, i) =>
    chunk(i, `${i + 1}. Clause`, `${i + 1}. Clause. ` + 'Obligation text here. '.repeat(55)));
  const groups = groupChunks(chunks as any);
  assert.ok(groups.length <= 4, `expected <=4 groups, got ${groups.length}`);
  assert.equal(MAP_GROUP_MAX_CHARS, 18000);
  // Coverage unchanged: every chunk partitioned exactly once.
  assert.equal(new Set(groups.flatMap((g) => g.chunkIds)).size, 31);
});

test('extractive preview flags real exposures with exact quotes, provisionally', () => {
  const chunks = [
    chunk(0, '12. Liability', '12. Liability. The Provider liability shall be unlimited in respect of data breaches. Each party shall indemnify the other against all losses arising from negligence.'),
    chunk(1, '19. Term', '19. Term. This Agreement shall automatically renew for successive periods unless notice is given.'),
    chunk(2, '5. Services', '5. Services. The Provider shall provide the hosted platform during business hours.'),
  ];
  const groups = groupChunks(chunks as any);
  const results = groups.map((g) => extractiveGroupResult(g, true));
  assert.ok(results.every((r) => r.provisional === true));
  const risks = results.flatMap((r) => r.risks);
  assert.ok(risks.length >= 3, `expected >=3 risks, got ${risks.length}`);
  const source = chunks.map((c) => c.content).join(' ');
  for (const r of risks) assert.ok(source.includes(r.source_quote), `quote not in source: ${r.source_quote}`);
  assert.equal(extractiveRisks(groupChunks([chunks[2]] as any)[0]).length, 0, 'benign section invents nothing');
});

test('pipeline is parallel, unpaced, progressive and column-pruned', () => {
  const src = readFileSync(new URL('../src/lib/analysis/pipeline.ts', import.meta.url), 'utf8');
  assert.match(src, /GROUP_CONCURRENCY = 4/);
  assert.match(src, /Promise\.allSettled/);
  assert.doesNotMatch(src, /MIN_CALL_GAP_MS/);
  assert.match(src, /extractiveGroupResult\(g, true\)/); // instant preview seed
  assert.match(src, /select\('id, content, clause_title, page_number, chunk_index'\)/);
  assert.doesNotMatch(src, /\.select\('\*'\)/);
});

test('embeddings parallel, upload batched, ask fast path present', () => {
  const gemini = readFileSync(new URL('../src/lib/gemini.ts', import.meta.url), 'utf8');
  assert.match(gemini, /CONCURRENCY = 3/);
  assert.match(gemini, /gemini-2\.5-flash/);
  const upload = readFileSync(new URL('../src/app/api/upload/route.ts', import.meta.url), 'utf8');
  assert.match(upload, /ask_ready: true/);
  assert.match(upload, /chunkRecords\.slice\(i, i \+ 100\)/);
  const retriever = readFileSync(new URL('../src/lib/rag/retriever.ts', import.meta.url), 'utf8');
  assert.match(retriever, /deterministicRelevantChunks/);
});
