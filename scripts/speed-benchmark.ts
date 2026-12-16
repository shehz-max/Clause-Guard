/**
 * Speed benchmark: old vs new analysis architecture across document
 * sizes. Measures the deterministic parts locally (grouping +
 * extractive preview) and models LLM time from call counts, since
 * provider latency/quota is the variable part.
 *
 * Run: node scripts/speed-benchmark.ts
 */
import { groupChunks } from '../src/lib/analysis/map-reduce.ts';
import { extractiveGroupResult } from '../src/lib/analysis/extractive.ts';

const CHARS_PER_PAGE = 2600;
const CHUNK_CHARS = 1200; // ~600-token chunks with overlap
const LLM_CALL_S = 8; // observed Gemini flash group call, mid estimate
const OLD_GAP_S = 8;
const CONCURRENCY = 4;

function syntheticChunks(pages: number) {
  const totalChars = pages * CHARS_PER_PAGE;
  const n = Math.ceil(totalChars / CHUNK_CHARS);
  const body =
    'The Provider shall provide the services. Liability shall be unlimited for data breaches. ' +
    'Either party may terminate for convenience on ninety days written notice. ' +
    'Fees may increase once per year. This agreement shall automatically renew unless notice is given. ';
  return Array.from({ length: n }, (_, i) => ({
    id: `c${i}`,
    content: `${i + 1}. Clause ${i + 1}. ` + body.repeat(Math.ceil(CHUNK_CHARS / body.length)).slice(0, CHUNK_CHARS),
    clause_title: `${i + 1}. Clause ${i + 1}`,
    page_number: Math.floor((i * CHUNK_CHARS) / CHARS_PER_PAGE) + 1,
    chunk_index: i,
  }));
}

console.log('pages | chunks | OLD groups/calls | OLD est. analysis | NEW groups/calls | NEW est. analysis | extractive preview (measured) | embedding quota floor (free 100 texts/min)');
for (const pages of [14, 50, 100, 500, 1000]) {
  const chunks = syntheticChunks(pages);
  const oldGroups = groupChunks(chunks as any, 6500, 6).length;
  const newGroups = groupChunks(chunks as any).length;
  const oldS = oldGroups * (LLM_CALL_S + OLD_GAP_S) + 3 * (LLM_CALL_S + OLD_GAP_S);
  const newS = Math.ceil(newGroups / CONCURRENCY) * LLM_CALL_S + LLM_CALL_S;
  const t0 = performance.now();
  const groups = groupChunks(chunks as any);
  groups.forEach((g) => extractiveGroupResult(g, true));
  const previewMs = Math.round(performance.now() - t0);
  const embedMin = (chunks.length / 100).toFixed(1);
  console.log(
    `${pages} | ${chunks.length} | ${oldGroups} | ~${Math.round(oldS / 60 * 10) / 10} min | ${newGroups} | ~${newS}s | ${previewMs}ms | ~${embedMin} min`,
  );
}
console.log('\nNotes: Ask is available as soon as indexing finishes (before analysis).');
console.log('Free-tier embedding quota (100 texts/min) is the large-doc floor; paid tier removes it.');
console.log('Current upload caps: 10MB / 1.5M chars (~575 pages) — see report for the large-doc path.');
