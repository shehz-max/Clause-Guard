import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rewriteFollowUpQuery } from '../src/lib/rag/relevance.ts';
import { validateAnswerCitations } from '../src/lib/rag/citations.ts';
import { extractiveRisks } from '../src/lib/analysis/extractive.ts';
import { groupChunks } from '../src/lib/analysis/map-reduce.ts';
import { isDailyQuotaError } from '../src/lib/prompt-guard.ts';

const chunk = (id: string, title: string, content: string) => ({
  id, clause_title: title, content, page_number: 1, chunk_index: 0,
  char_start: 0, char_end: content.length, similarity: 0.9,
} as any);

test('repeat answer: standalone two-concept question does not inherit prior topic', () => {
  const q = rewriteFollowUpQuery('What is the governing law?', [
    'Is there a liability cap or indemnity clause?',
  ]);
  assert.equal(q, 'What is the governing law?');
  // Anaphoric follow-up still inherits.
  const follow = rewriteFollowUpQuery('And its cap for the other party?', [
    'What is the liability cap?',
  ]);
  assert.match(follow, /liability cap/);
});

test('repeat answer: duplicate cited sentence renders once', () => {
  const chunks = [chunk('c1', '17. Liability',
    'The aggregate liability of either party shall not exceed twelve months Charges.')];
  const answer = 'The aggregate liability shall not exceed twelve months Charges [1]. '
    + 'The aggregate liability shall not exceed twelve months Charges [1].';
  const v = validateAnswerCitations(answer, 1, chunks);
  assert.equal(v.valid, true);
  assert.equal((v.text.match(/shall not exceed/g) || []).length, 1);
});

test('false risks: definitions, exclusive remedy, capped protections not flagged', () => {
  const group = groupChunks([
    chunk('c1', '1. Definitions', 'Indemnified Party means a party entitled to indemnification under clause 16.'),
    chunk('c2', '2. Remedies', 'The service credits are the Customer exclusive remedy for service failures.'),
    chunk('c3', '3. Fees', 'The Provider may increase fees annually, capped at CPI plus two percent.'),
    chunk('c4', '4. Assignment', 'Either party may assign this agreement to an affiliate without prior written consent.'),
    chunk('c5', '5. Liability', 'Liability is not limited to direct damages. The aggregate liability shall not exceed twelve months Charges. Nothing limits liability for fraud.'),
  ] as any)[0];
  const titles = extractiveRisks(group).map((r: any) => r.title);
  assert.deepEqual(titles, []);
});

test('false risks: real exposure still flagged', () => {
  const group = groupChunks([
    chunk('c1', '16. Indemnities', 'The Provider shall indemnify the Customer against any and all losses.'),
    chunk('c2', '9. Exclusivity', 'The Customer appoints the Provider as its exclusive supplier of hosting services.'),
  ] as any)[0];
  const titles = extractiveRisks(group).map((r: any) => r.title);
  assert.ok(titles.some((t: string) => t.startsWith('Broad indemnity')));
  assert.ok(titles.some((t: string) => t.startsWith('Non-compete')));
});

test('4 groups: daily quota detected, minute limit is not daily', () => {
  assert.equal(isDailyQuotaError(new Error('429 quota exceeded: requests per day')), true);
  assert.equal(isDailyQuotaError(new Error('429 rate limit, retry in 30s')), false);
});

test('status processing: complete phase reconciles to analyzed; Gemini primary', () => {
  const pipeline = readFileSync('src/lib/analysis/pipeline.ts', 'utf8');
  assert.match(pipeline, /state\.phase === 'complete'[\s\S]{0,400}status: 'analyzed'/);
  assert.match(pipeline, /const preferred = 'gemini' as const;/);
  const status = readFileSync('src/app/api/contract/status/route.ts', 'utf8');
  assert.match(status, /state\?\.phase === 'complete'[\s\S]{0,300}status: 'analyzed'/);
  const analyzer = readFileSync('src/lib/analysis/group-analyzer.ts', 'utf8');
  assert.match(analyzer, /fallbackUsed/);
  assert.doesNotMatch(analyzer, /isRateLimitError\(err\) && !isDailyQuotaError\(err\)/);
});
