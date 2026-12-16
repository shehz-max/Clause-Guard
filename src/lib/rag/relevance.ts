import type { ChunkMatch } from './hybrid-search';
import { stemWord, expandStem, stemSet, tokenize } from '../claim-verify.ts';

// Implicit relevance is deliberately excluded: a related clause is not
// evidence for a legal inference the contract never makes.
//
// Brutal-test fixes: short legal terms (law/cap/fee/IP/VAT) survive,
// stemming + synonyms match governed/governing, exit/terminate,
// cap/"shall not exceed"; title matching is word-boundary (term no
// longer matches Termination, late no longer matches Related) — the
// title fast path skips the LLM gates, so a substring hit there was
// a wrong clause straight to the answer model; single-term queries
// can pass on body evidence, not only on a title.

const STOPWORDS = new Set(['what', 'when', 'where', 'which', 'does', 'the', 'and', 'for', 'are', 'this', 'that', 'with', 'from', 'under', 'about', 'into', 'have', 'has', 'can', 'may', 'must', 'shall', 'will', 'any', 'all', 'per', 'how', 'who', 'why', 'say', 'says', 'state', 'states', 'contract', 'agreement', 'clause', 'document', 'party', 'parties', 'its', 'it', 'other', 'there', 'their', 'them', 'then', 'than', 'also', 'much', 'many', 'long', 'given', 'please', 'tell', 'show', 'explain']);

/** Short terms that are real legal topics despite their length. */
const SHORT_LEGAL_TERMS = new Set(['ip', 'law', 'cap', 'fee', 'vat', 'sla', 'tax', 'rent', 'term', 'cure', 'exit', 'data', 'audit']);

export function queryTerms(query: string): string[] {
  return [...new Set(tokenize(query)
    .filter((t) => (t.length >= 4 || SHORT_LEGAL_TERMS.has(t)) && !STOPWORDS.has(t)))];
}

/** Distinct query concepts as stems (synonym-expanded at match time). */
export function queryConcepts(query: string): string[] {
  return [...new Set(queryTerms(query).map(stemWord))];
}

function conceptMatches(concept: string, stems: Set<string>): boolean {
  return [...expandStem(concept)].some((s) => stems.has(s));
}

/** Word-boundary (stem) title match: does the clause title name any
 *  asked topic? "term" does not match "Termination"; "termination"
 *  does. */
export function titleMatchesQuery(query: string, clauseTitle: string | null | undefined): boolean {
  if (!clauseTitle) return false;
  const titleStems = stemSet(clauseTitle);
  return queryConcepts(query).some((c) => conceptMatches(c, titleStems));
}

export function matchedConcepts(query: string, text: string): string[] {
  const stems = stemSet(text);
  return queryConcepts(query).filter((c) => conceptMatches(c, stems));
}

/**
 * Deterministic relevance fallback for when the LLM gate itself fails
 * (provider 429/timeout/malformed JSON). Failing closed there turned a
 * provider error into a false "not in document" refusal for clauses
 * that plainly exist. A chunk passes on strong lexical evidence:
 * a title naming the topic, a single-concept query matched in the
 * body, or at least two distinct concepts (and at least half of a
 * long query's concepts) in the body. A missing topic (governing
 * law in a contract without it) has neither and still refuses.
 */
export function deterministicRelevantChunks(query: string, chunks: ChunkMatch[]): ChunkMatch[] {
  const concepts = queryConcepts(query);
  if (concepts.length === 0) return [];
  const needed = concepts.length === 1 ? 1 : Math.max(2, Math.ceil(concepts.length / 2));
  return chunks.filter((chunk) => {
    if (titleMatchesQuery(query, chunk.clause_title)) return true;
    const bodyStems = stemSet(chunk.content || '');
    const distinct = concepts.filter((c) => conceptMatches(c, bodyStems)).length;
    return distinct >= needed;
  });
}

/** Lexical pre-rank: title concept hits weigh most, then body hits. */
export function lexicalRank(query: string, chunks: ChunkMatch[]): ChunkMatch[] {
  const concepts = queryConcepts(query);
  return chunks.map((chunk, index) => {
    const titleStems = stemSet(chunk.clause_title || '');
    const bodyTokens = tokenize(chunk.content || '').map(stemWord);
    const score = concepts.reduce((sum, concept) => {
      const expanded = expandStem(concept);
      const titleHit = [...expanded].some((s) => titleStems.has(s)) ? 10 : 0;
      const bodyHits = Math.min(bodyTokens.filter((t) => expanded.has(t)).length, 5);
      return sum + titleHit + bodyHits;
    }, 0);
    return { chunk, index, score };
  }).sort((a, b) => b.score - a.score || a.index - b.index).map((x) => x.chunk);
}

/**
 * Gate excerpt aligned with the answer window: the reranker (600
 * chars) and CRAG (900) used to see less of a chunk than the answer
 * model (full ~2400), so governing law at the end of a long General
 * clause was invisible to both gates and refused. Gates now get up
 * to `maxChars` centred on the best query-concept match.
 */
export function gateExcerpt(query: string, content: string, maxChars = 2400): string {
  const text = String(content || '');
  if (text.length <= maxChars) return text;
  const concepts = queryConcepts(query);
  const lower = text.toLowerCase();
  let bestIndex = -1;
  let bestScore = -1;
  const positions: number[] = [];
  for (const word of lower.matchAll(/[a-z0-9]+/g)) {
    const stem = stemWord(word[0]);
    if (concepts.some((c) => expandStem(c).has(stem))) positions.push(word.index ?? 0);
  }
  for (const pos of positions) {
    const start = Math.max(0, pos - Math.floor(maxChars / 3));
    const windowStems = stemSet(text.slice(start, start + maxChars));
    const score = concepts.filter((c) => conceptMatches(c, windowStems)).length;
    if (score > bestScore) { bestScore = score; bestIndex = start; }
  }
  if (bestIndex < 0) return text.slice(0, maxChars);
  if (bestIndex <= 300) return text.slice(0, maxChars);
  const head = text.slice(0, 300);
  const body = text.slice(bestIndex, bestIndex + (maxChars - head.length - 5));
  return `${head}\n...\n${body}`;
}

/**
 * Standalone-query rewrite for follow-ups. Retrieval used only the
 * latest message, so "And what about its cap for the other party?"
 * reduced to the term "other" and false-refused. When the latest
 * question is anaphoric or very short, carry the previous user
 * question's topic into the retrieval/answer query. Prior ASSISTANT
 * text is never used (not evidence).
 */
export function rewriteFollowUpQuery(latest: string, priorUserQuestions: string[]): string {
  const clean = String(latest || '').trim();
  const prior = [...priorUserQuestions].reverse().find((q) => q && q.trim() && q.trim() !== clean);
  if (!prior) return clean;
  const lower = clean.toLowerCase();
  // "this/that contract|agreement|document|clause" points at the
  // document being searched, not at the previous question. Treating
  // it as anaphoric made "What is the governing law under this
  // contract?" inherit the prior liability topic and repeat that
  // answer. Only true pronouns / continuation openers inherit.
  const documentDeictic = /\b(this|that)\s+(contract|agreement|document|clause|section)\b/.test(lower);
  const anaphoric = /\b(it|its|them|they|those|these|the other|same|above)\b/.test(lower)
    || /^(and|what about|how about|also)\b/.test(lower)
    || (!documentDeictic && /\b(that|this)\b/.test(lower) && queryConcepts(clean).length <= 1);
  const concepts = queryConcepts(clean);
  // A standalone two-concept question ("What is the governing
  // law?") is complete on its own. The old <3 threshold appended
  // the previous question, so Ask repeated the previous answer.
  // A one-concept standalone legal topic ("Jurisdiction?") is also
  // complete; only anaphoric wording or a fragment with no topic
  // concept inherits prior terms.
  if (concepts.length >= 2) return clean;
  if (!anaphoric && concepts.length >= 1) return clean;
  const missing = queryTerms(prior).filter((t) => !lower.includes(t));
  if (missing.length === 0) return clean;
  return `${clean} (context from previous question: ${prior.trim()})`;
}

/**
 * Cross-reference / defined-term expansion for multi-hop questions.
 * The fast path narrowed to the deterministic subset and dropped
 * the Definitions chunk ("Charges means...") and the 17.4 carve-out
 * that the liability clause itself pointed at.
 */
export function expandCrossReferences(selected: ChunkMatch[], pool: ChunkMatch[], cap = 7): ChunkMatch[] {
  const out = [...selected];
  const have = new Set(out.map((c) => c.id));
  const selectedText = selected.map((c) => c.content || '').join('\n');
  const refs = new Set<string>();
  for (const m of selectedText.matchAll(/\b(?:clause|section|article|paragraph)\s+(\d+(?:\.\d+)*)/gi)) refs.add(m[1]);
  for (const m of selectedText.matchAll(/\bschedule\s+(\d+|[A-Z])\b/gi)) refs.add(`schedule ${m[1].toLowerCase()}`);
  const definedTerms = new Set<string>();
  for (const m of selectedText.matchAll(/\b([A-Z][a-z]+(?:\s[A-Z][a-z]+)?)\b/g)) {
    if (!['The', 'This', 'Each', 'Either', 'Nothing', 'Subject'].includes(m[1])) definedTerms.add(m[1].toLowerCase());
  }
  for (const chunk of pool) {
    if (out.length >= cap) break;
    if (have.has(chunk.id)) continue;
    const title = (chunk.clause_title || '').toLowerCase();
    const titleNumber = title.match(/^(\d+(?:\.\d+)*)\b/)?.[1];
    const isRef = (titleNumber && refs.has(titleNumber))
      || [...refs].some((r) => r.startsWith('schedule') && title.includes(r));
    const isDefinition = /definition/.test(title)
      && [...definedTerms].some((term) => (chunk.content || '').toLowerCase().includes(`${term} means`));
    if (isRef || isDefinition) {
      out.push(chunk);
      have.add(chunk.id);
    }
  }
  return out;
}
