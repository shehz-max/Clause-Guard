import type { ChunkMatch } from './hybrid-search';
import { verifyClaim, contentStems } from '../claim-verify.ts';
import { escapeUntrusted } from '../prompt-guard.ts';

export interface CitationMap {
  [citationNumber: string]: ChunkMatch;
}

/**
 * Persisted citation shape stored on chat_messages.citations (JSONB).
 * This is what makes a citation survive a refresh pointing at the exact
 * chunk it was issued for, instead of falling back to another answer's
 * map. Keep it small: ids and labels only, never chunk text.
 */
export interface PersistedCitation {
  citation_number: number; // 1-based, matches the [n] in the answer text
  chunk_id: string;
  page_number: number | null;
  clause_title: string | null;
  char_start: number | null;
  char_end: number | null;
}

export function generateCitationMap(chunks: ChunkMatch[]): CitationMap {
  const map: CitationMap = {};
  chunks.forEach((chunk, index) => {
    map[(index + 1).toString()] = chunk;
  });
  return map;
}

export function toPersistedCitations(map: CitationMap): PersistedCitation[] {
  return Object.entries(map)
    .map(([number, chunk]) => ({
      citation_number: parseInt(number, 10),
      chunk_id: chunk.id,
      page_number: chunk.page_number ?? null,
      clause_title: chunk.clause_title ?? null,
      char_start: chunk.char_start ?? null,
      char_end: chunk.char_end ?? null,
    }))
    .filter((c) => Number.isFinite(c.citation_number) && typeof c.chunk_id === 'string')
    .sort((a, b) => a.citation_number - b.citation_number);
}

export function formatContextWithCitations(chunks: ChunkMatch[]): string {
  // Chunk text is counterparty-drafted data: escape forged citation
  // markers / delimiter breakouts in the prompt copy so an injected
  // "[1]" inside a clause cannot pre-cite itself. The caller wraps
  // the whole block in UNTRUSTED delimiters (prompt-guard.ts).
  return chunks.map((chunk, index) => {
    return `[${index + 1}] Section: ${escapeUntrusted(chunk.clause_title || 'Unknown Section')}\n${escapeUntrusted(chunk.content)}`;
  }).join('\n\n');
}

export interface CitationValidation {
  valid: boolean;
  text: string;
  citedNumbers: number[];
  invalidNumbers: number[];
  uncitedSentences: string[];
  /** Cited segments dropped by claim-level verification, with reasons. */
  rejectedSegments: { text: string; reasons: string[] }[];
  /** The model correctly refused (rule 5); not a validation failure. */
  isRefusal: boolean;
}

export const MODEL_REFUSAL_TEXT = 'This information is not present in the provided contract.';

/**
 * Split an answer into claim segments. The old splitter required a
 * capital after a period and exempted sentences under 25 chars, so
 * one real citation laundered arbitrary extra claims via semicolons,
 * lowercase next sentences, newline list lines, short fragments
 * ("Law: Delaware.") and no-period multi-claim answers. Now every
 * segment — split on . ! ? ; and newlines, any case — must carry
 * its own citation and pass claim verification, or it is dropped.
 */
export function splitClaimSegments(text: string): string[] {
  const masked = text
    .replace(/(\d)\.(\d)/g, '$1\u0001$2')
    .replace(/\b(e\.g|i\.e|U\.S|No|Mr|Ms|Dr)\./g, '$1\u0001');
  return masked
    .split(/\n+|(?<=[.!?;])\s+/)
    .map((part) => part.replace(/\u0001/g, '.').replace(/^\s*[-•*]\s*/, '').trim())
    .filter(Boolean);
}

/**
 * Post-generation cite-or-refuse gate, now claim-level.
 *
 * Form: invented/out-of-range markers are removed; uncited segments
 * are dropped, never shown (refusing the whole answer because the
 * model added one uncited intro sentence was a false refusal).
 * Meaning: when the cited chunks are supplied (the Ask route always
 * supplies them), each cited segment is verified against its cited
 * chunk(s) — numbers/dates/parties/negation/party-role/overlap via
 * claim-verify.ts. A segment that flips USD 500,000 to 50,000, adds
 * a "not", swaps Customer/Supplier, or cites the wrong chunk for
 * governing law is dropped; if nothing verified survives, the
 * answer is invalid and the caller refuses rather than guessing.
 * The model's own rule-5 refusal is recognised as a refusal, not
 * a validation failure (it used to cost a retry and read as a
 * system error).
 */
export function validateAnswerCitations(
  text: string,
  citationCount: number,
  citedChunks?: ChunkMatch[],
): CitationValidation {
  const invalid = new Set<number>();
  const cleaned = String(text || '').replace(/\[(\d+)\]/g, (marker, raw) => {
    const n = Number(raw);
    if (!Number.isInteger(n) || n < 1 || n > citationCount) {
      invalid.add(n);
      return '';
    }
    return marker;
  }).replace(/[ \t]{2,}/g, ' ').replace(/\s+([.,;:!?])/g, '$1').trim();

  const isRefusalOnly = /^this information is not present in the provided contract\.?$/i.test(cleaned)
    || /^not in document\b/i.test(cleaned);
  if (isRefusalOnly) {
    return {
      valid: true,
      text: MODEL_REFUSAL_TEXT,
      citedNumbers: [],
      invalidNumbers: [...invalid].sort((a, b) => a - b),
      uncitedSentences: [],
      rejectedSegments: [],
      isRefusal: true,
    };
  }

  const segments = splitClaimSegments(cleaned);
  const seenClaims: string[] = [];
  const claimKey = (segment: string) => segment
    .replace(/\[\d+\]/g, '')
    .toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const isRepeatClaim = (segment: string) => {
    const key = claimKey(segment);
    if (!key) return true;
    const words = new Set(key.split(' '));
    return seenClaims.some((seen) => {
      if (seen === key || seen.includes(key) || key.includes(seen)) return true;
      const seenWords = new Set(seen.split(' '));
      const overlap = [...words].filter((w) => seenWords.has(w)).length;
      const union = new Set([...words, ...seenWords]).size;
      return union > 0 && overlap / union >= 0.88;
    });
  };
  const uncitedSentences: string[] = [];
  const rejectedSegments: { text: string; reasons: string[] }[] = [];
  const kept: string[] = [];

  for (const segment of segments) {
    const markers = [...segment.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1]));
    if (markers.length === 0) {
      // No exemption for short fragments: "Law: Delaware." is a claim.
      if (/[a-z]{2,}/i.test(segment)) uncitedSentences.push(segment);
      continue;
    }
    if (citedChunks && citedChunks.length > 0) {
      const claimText = segment.replace(/\[\d+\]/g, '').trim();
      // A bare fragment ("Delaware [1].") is not a verified claim:
      // require a predicate-sized segment.
      if (contentStems(claimText).length < 2 || claimText.split(/\s+/).length < 3) {
        rejectedSegments.push({ text: segment, reasons: ['fragment without a verifiable claim'] });
        continue;
      }
      const evidenceText = markers
        .map((n) => citedChunks[n - 1])
        .filter(Boolean)
        .map((c) => `${c.clause_title || ''}\n${c.content}`)
        .join('\n');
      const verdict = verifyClaim(claimText, evidenceText);
      if (!verdict.ok) {
        rejectedSegments.push({ text: segment, reasons: verdict.reasons });
        continue;
      }
    }
    // Models sometimes restate the same cited sentence twice;
    // a repeat is not a second fact and must not render twice.
    if (isRepeatClaim(segment)) continue;
    seenClaims.push(claimKey(segment));
    kept.push(segment);
  }

  const keptText = kept.join(' ').trim();
  const keptCited = new Set([...keptText.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1])));
  return {
    valid: keptCited.size > 0,
    text: keptCited.size > 0 ? keptText : cleaned,
    citedNumbers: [...keptCited].sort((a, b) => a - b),
    invalidNumbers: [...invalid].sort((a, b) => a - b),
    uncitedSentences,
    rejectedSegments,
    isRefusal: false,
  };
}
