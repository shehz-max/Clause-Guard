import test from 'node:test';
import assert from 'node:assert/strict';
import { deterministicRelevantChunks, queryTerms } from '../src/lib/rag/relevance.ts';
import { lexicalRank } from '../src/lib/rag/relevance.ts';
import { validateAnswerCitations } from '../src/lib/rag/citations.ts';
import { makeBudget, runBudgetedStep } from '../src/lib/analysis/retry.ts';
import { selectEvenly, selectRiskChunks, ANALYSIS_LIMITS } from '../src/lib/analysis/coverage.ts';
import { retryDelayMs } from '../src/lib/analysis/retry.ts';

const chunk = (title: string, content: string) => ({
  id: title, content, chunk_index: 0, clause_title: title, page_number: 1,
  char_start: 0, char_end: content.length, semantic_rank: 1, keyword_rank: 1, rrf_score: 1,
});

const termination = chunk('20. Termination', '20.3 Customer may terminate for convenience after month 18 by giving at least 90 days written notice.');
const confidentiality = chunk('10. Confidentiality', 'Each Party shall keep Confidential Information secret for 5 years after termination.');
const charges = chunk('4. Charges', 'Customer shall pay charges within 30 days. Tax may be withheld if required by law.');

test('CRAG deterministic fallback passes termination, refuses governing law', () => {
  const chunks = [confidentiality, charges, termination];
  const hit = deterministicRelevantChunks('What is the termination notice period?', chunks);
  assert.ok(hit.includes(termination));
  const miss = deterministicRelevantChunks('What is the governing law of this contract?', chunks);
  assert.equal(miss.length, 0);
});

test('query terms drop stopwords and contract boilerplate', () => {
  assert.deepEqual(queryTerms('What does the contract say about termination?'), ['termination']);
});

test('lexical rank puts the titled clause first', () => {
  const ranked = lexicalRank('termination notice', [confidentiality, charges, termination]);
  assert.equal(ranked[0], termination);
});

test('validator drops uncited intro instead of refusing the whole answer', () => {
  const v = validateAnswerCitations(
    'Here are the termination rights in this agreement. Customer may terminate for convenience after month 18 with 90 days notice [1].',
    1,
  );
  assert.equal(v.valid, true);
  assert.ok(!v.text.includes('Here are'));
  assert.ok(v.text.includes('90 days'));
  assert.equal(v.uncitedSentences.length, 1);
});

test('validator still rejects answers with no surviving citation', () => {
  const v = validateAnswerCitations('The governing law is Delaware law and disputes go to arbitration.', 2);
  assert.equal(v.valid, false);
});

test('validator does not split on clause numbers', () => {
  const v = validateAnswerCitations('Under Clause 20.3 Customer may terminate after month 18 with 90 days notice [1].', 1);
  assert.equal(v.valid, true);
  assert.equal(v.uncitedSentences.length, 0);
});

test('analysis selection spans the document, late clauses included', () => {
  const many = Array.from({ length: 32 }, (_, i) => chunk(`${i + 1}. Clause ${i + 1}`, 'ordinary obligation text'));
  many[23] = chunk('20. Termination', 'terminate terminate notice liability indemnify');
  many[20] = chunk('17. Liability', 'liability liability damages indemnify');
  const risk = selectRiskChunks(many, ANALYSIS_LIMITS.riskChunks);
  assert.ok(risk.some((c) => c.clause_title === '20. Termination'));
  const evenly = selectEvenly(many, 8);
  assert.equal(evenly[0], many[0]);
  assert.equal(evenly[evenly.length - 1], many[31]);
});

test('retry delay honors provider-stated wait, else backs off', () => {
  assert.equal(retryDelayMs(new Error('Rate limit, try again in 7.5s'), 0), 8000);
  assert.equal(retryDelayMs(new Error('boom'), 0), 4000);
  assert.equal(retryDelayMs(new Error('boom'), 1), 12000);
});

test('analysis prompt budgets fit the per-minute token limit', () => {
  const approxTokens = (ANALYSIS_LIMITS.summaryChars
    + ANALYSIS_LIMITS.riskChunks * 1000
    + ANALYSIS_LIMITS.clauseChunks * 900
    + ANALYSIS_LIMITS.comparisonChunks * 800
    + ANALYSIS_LIMITS.deadlineChars) / 4;
  assert.ok(approxTokens < 11000, `sequential input ~${approxTokens} tokens`);
});


test('time-budgeted steps: skip past deadline, no long backoff sleep, hung step times out', async () => {
  const failed: string[] = [];
  const budget = makeBudget(100000);
  const skipped = await runBudgetedStep('risks', async () => [1], [] as number[], budget, failed, () => 99999, async () => {});
  assert.deepEqual(skipped, []); assert.deepEqual(failed, ['risks']);
  let attempts = 0; const failed2: string[] = [];
  const out = await runBudgetedStep('summary', async () => { attempts++; throw new Error('429 try again in 20s'); }, 'fb', budget, failed2, () => 0, async () => { throw new Error('must not sleep'); });
  assert.equal(out, 'fb'); assert.equal(attempts, 1); assert.deepEqual(failed2, ['summary']);
  const failed3: string[] = [];
  const t0 = Date.now();
  const out3 = await runBudgetedStep('clauses', () => new Promise<string>(() => {}), 'fb', { ...budget, stepTimeoutMs: 50 }, failed3);
  assert.equal(out3, 'fb'); assert.ok(Date.now() - t0 < 2000); assert.deepEqual(failed3, ['clauses']);
});
