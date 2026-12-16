import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseLlmJson } from '../src/lib/llm-json.ts';

test('parses plain JSON array', () => {
  assert.deepEqual(parseLlmJson<boolean[]>('[true, false]'), [true, false]);
});
test('parses fenced JSON', () => {
  assert.deepEqual(parseLlmJson<number[]>('```json\n[2,0]\n```'), [2, 0]);
});
test('parses JSON wrapped in reasoning prose', () => {
  assert.deepEqual(parseLlmJson<boolean[]>('The first chunk is relevant.\n[true]\nDone.'), [true]);
});
test('throws when no JSON payload', () => {
  assert.throws(() => parseLlmJson('no payload here'));
});
