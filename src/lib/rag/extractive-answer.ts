import type { ChunkMatch } from './hybrid-search';
import { matchedConcepts, queryConcepts } from './relevance.ts';

export interface ExtractiveCitedAnswer {
  text: string;
  citedNumbers: number[];
  matchedConcepts: string[];
}

interface Candidate {
  chunkIndex: number;
  quote: string;
  matched: string[];
  titleMatched: string[];
  score: number;
}

function sentencesOf(text: string): string[] {
  const out: string[] = [];
  for (const rawLine of String(text || '').split(/\n+/)) {
    const line = rawLine.replace(/\s+/g, ' ').trim();
    if (line.length < 25) continue;
    const masked = line
      .replace(/(\d)\.(\d)/g, '$1\u0001$2')
      .replace(/\b(e\.g|i\.e|U\.S|No|Mr|Ms|Dr)\./g, '$1\u0001');
    for (const part of masked.split(/(?<=[.!?])\s+(?=[A-Z0-9("])/)) {
      const sentence = part.replace(/\u0001/g, '.').trim();
      if (sentence.length >= 25) out.push(sentence);
    }
  }
  return out;
}

function excerpt(sentence: string, maxChars = 650): string {
  if (sentence.length <= maxChars) return sentence;
  const cut = sentence.slice(0, maxChars);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 300 ? cut.slice(0, lastSpace) : cut).trim()}...`;
}

/**
 * Deterministic rescue for a model false refusal.
 *
 * Retrieval/CRAG can correctly surface "16. Indemnities" and the
 * answer model can still reply "not present" (live hard test,
 * 16 Dec 2026). Treating that model refusal as final produced a
 * NOT IN DOCUMENT answer citing the very clause that answered the
 * question. When the screened excerpts contain strong lexical
 * evidence, quote the exact contract sentence(s) with citations
 * instead of refusing. This never paraphrases or infers: every
 * quoted word is copied from the cited chunk.
 *
 * Strong evidence means a sentence matching at least two distinct
 * query concepts, a sentence matching a concept named in its clause
 * title, or a single-concept question matched in the body. A lone
 * related word is not enough: "governing law" against a contract
 * that merely mentions "laws" still refuses.
 */
export function buildExtractiveCitedAnswer(
  query: string,
  chunks: ChunkMatch[],
): ExtractiveCitedAnswer | null {
  const concepts = queryConcepts(query);
  if (concepts.length === 0 || chunks.length === 0) return null;

  const asksGoverningLaw = /\b(governing law|choice of law|laws? (that )?govern|governed by)\b/i.test(query);
  const asksJurisdiction = /\b(jurisdiction|venue|which courts?)\b/i.test(query);
  const asksCap = concepts.includes('cap');
  const asksIndemnity = concepts.some((c) => c.startsWith('indemn'));
  const candidates: Candidate[] = [];
  chunks.forEach((chunk, chunkIndex) => {
    const titleMatched = matchedConcepts(query, chunk.clause_title || '');
    for (const sentence of sentencesOf(chunk.content || '')) {
      // Semantic guards: lexical overlap is not evidence for these
      // topics. "Comply with laws governing its business" is not a
      // choice-of-law clause, and a fraud carve-out is not a cap.
      if ((asksGoverningLaw || asksJurisdiction)
        && !/\b(governing law|governed by|construed in accordance with the laws?|interpreted in accordance with the laws?|laws of [A-Z][A-Za-z ]{2,40} (shall|will)? ?(govern|apply)|[A-Z][a-z]+ law (shall|will)? ?governs?|subject to the laws of|exclusive jurisdiction|submit(s|ted)? to the jurisdiction|jurisdiction of the courts?|courts? of [A-Z][A-Za-z ]{2,40} (shall|will) have jurisdiction|venue (is|shall be))\b/i.test(sentence)) continue;
      if (asksCap && !asksIndemnity
        && !/\b(cap|capped|shall not exceed|maximum aggregate|aggregate liability|liability (is|shall be) limited|limited to)\b/i.test(sentence)) continue;
      const matched = matchedConcepts(query, sentence);
      const strong =
        matched.length >= 2 ||
        (titleMatched.length > 0 && matched.length > 0) ||
        (concepts.length === 1 && matched.length === 1);
      if (!strong) continue;
      candidates.push({
        chunkIndex,
        quote: excerpt(sentence),
        matched,
        titleMatched,
        // Prefer operative obligation sentences over carve-outs:
        // "aggregate liability shall not exceed..." must outrank
        // "nothing limits liability for fraud" for a cap question.
        score: matched.length * 10 + titleMatched.length * 3
          + (/\b(shall|must|will)\b/i.test(sentence) ? 1 : 0)
          - (/\b(nothing|never|no)\b/i.test(sentence) && !/\b(no|not|never|without)\b/i.test(query) ? 4 : 0)
          - Math.min(sentence.length / 250, 2),
      });
    }
  });
  if (candidates.length === 0) return null;

  candidates.sort((a, b) => b.score - a.score || a.chunkIndex - b.chunkIndex);
  const picked: Candidate[] = [];
  const covered = new Set<string>();
  const seenQuotes = new Set<string>();
  for (const candidate of candidates) {
    if (picked.length >= 3) break;
    const quoteKey = candidate.quote.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
    const quoteWords = new Set(quoteKey.split(' '));
    const nearDuplicate = [...seenQuotes].some((seen) => {
      if (seen === quoteKey || seen.includes(quoteKey) || quoteKey.includes(seen)) return true;
      const seenWords = new Set(seen.split(' '));
      const overlap = [...quoteWords].filter((w) => seenWords.has(w)).length;
      const union = new Set([...quoteWords, ...seenWords]).size;
      return union > 0 && overlap / union >= 0.85;
    });
    if (nearDuplicate) continue;
    const addsConcept = candidate.matched.some((concept) => !covered.has(concept));
    const addsChunk = picked.every((item) => item.chunkIndex !== candidate.chunkIndex);
    if (picked.length > 0 && !addsConcept && !(addsChunk && candidate.matched.length >= 2)) continue;
    picked.push(candidate);
    seenQuotes.add(quoteKey);
    candidate.matched.forEach((concept) => covered.add(concept));
  }
  if (picked.length === 0) return null;

  const existenceQuestion = /^\s*(is|are|does|do|has|have)\b/i.test(query);
  const lead = existenceQuestion ? 'Yes. The contract states' : 'The contract states';
  const text = [...picked]
    .sort((a, b) => a.chunkIndex - b.chunkIndex)
    .map((candidate, index) => `${index === 0 ? `${lead}: ` : ''}“${candidate.quote}” [${candidate.chunkIndex + 1}].`)
    .join(' ');

  return {
    text,
    citedNumbers: [...new Set(picked.map((candidate) => candidate.chunkIndex + 1))].sort((a, b) => a - b),
    matchedConcepts: [...covered],
  };
}
