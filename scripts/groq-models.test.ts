import { test } from 'node:test';
import assert from 'node:assert';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

// Groq deprecated llama-3.1-8b-instant / llama-3.3-70b-versatile on this
// account (HTTP 404 verified 16 Dec 2026), which silently killed analysis,
// reranking, CRAG and Ask. Guard against reintroducing them.
const DEPRECATED = ['llama-3.1-8b-instant', 'llama-3.3-70b-versatile'];
function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}
test('no deprecated Groq model ids in src', () => {
  for (const file of walk('src')) {
    if (!/\.(ts|tsx)$/.test(file)) continue;
    const text = readFileSync(file, 'utf8');
    for (const id of DEPRECATED) {
      const used = new RegExp(`groq\\(\\s*['"]${id}['"]|MODEL\\s*=\\s*['"]${id}['"]`);
      assert.ok(!used.test(text), `${file} uses deprecated model ${id}`);
    }
  }
});
test('verified replacement models configured', () => {
  const groq = readFileSync('src/lib/groq.ts', 'utf8');
  assert.match(groq, /openai\/gpt-oss-20b/);
  assert.match(groq, /openai\/gpt-oss-120b/);
});
