import test from 'node:test'; import assert from 'node:assert/strict';
import { stripMarkdown, pageLabel } from '../src/lib/text/markdown.ts';
import { computeQualityScorecard } from '../src/lib/quality/scorecard.ts';
test('stripMarkdown removes asterisks, keeps citation markers', () => {
  assert.equal(stripMarkdown('**Termination** requires *30 days* notice [1].'), 'Termination requires 30 days notice [1].');
  assert.equal(stripMarkdown('## Heading\nUse `code` here'), 'Heading\nUse code here');
});
test('pageLabel pluralizes', () => { assert.equal(pageLabel(1),'1 page'); assert.equal(pageLabel(3),'3 pages'); });
test('scorecard cited count excludes refusals carrying nearest-clause citation', () => {
  const s = computeQualityScorecard([
    {role:'user',content:'q1'},{role:'assistant',content:'Answer [1]',citations:[{index:0}]},
    {role:'user',content:'q2'},{role:'assistant',content:'NOT IN DOCUMENT. Closest clause [1]',citations:[{index:0}]},
  ]);
  assert.equal(s.citedAnswers,1); assert.equal(s.citationCoverage,100); assert.equal(s.refusalRate,50);
});
