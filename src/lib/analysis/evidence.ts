import type { MapGroup } from './map-reduce';
import { verifyClaim, stemSet, stemWord } from '../claim-verify.ts';
import { escapeUntrusted } from '../prompt-guard.ts';

/**
 * Evidence-ID extraction (best-backend architecture), hardened
 * after the brutal test.
 *
 * The model never writes quotes. Each sentence of the group is
 * pre-segmented server-side with a stable ID (E1, E2, ...); the
 * model returns evidence_ids only, and the server materializes the
 * exact quote, clause title, chunk id and page from source text.
 *
 * Fixes: sentences are FULL (the old 360-char truncation dropped
 * 12-80% of evidence while coverage still claimed "reviewed all"),
 * short sentences are kept ("Law: Delaware." / "Cap: USD 500,000."
 * used to vanish under the <20-char filter), table rows and
 * headings are evidence items, and coverage is a measured
 * percentage. Free text attached to a real evidence_id is now
 * claim-verified against that evidence (title/description/
 * summary/plain_english) or labelled unverified — an evidence ID
 * no longer launders invented text into "verified".
 */

export interface EvidenceItem {
  id: string;
  chunkId: string;
  clauseTitle: string | null;
  pageNumber: number | null;
  quote: string;
}

/**
 * Split text into evidence sentences. Line structure is preserved
 * first (table rows, headings and list lines are their own items,
 * with or without a terminating period), then prose lines split on
 * sentence terminators. Semicolons do NOT split: a semicolon clause
 * is part of the same obligation. Nothing is dropped for being
 * short; only pure punctuation/numbering fragments go.
 */
export function splitSentences(text: string): string[] {
  const out: string[] = [];
  for (const rawLine of String(text || '').split(/\n+/)) {
    const line = rawLine.replace(/\s+/g, ' ').trim();
    if (!line) continue;
    const isTableRow = line.includes('|') || /\t/.test(rawLine)
      || (/\d/.test(line) && / {2,}/.test(rawLine.trim()));
    if (isTableRow) {
      if (/[a-z0-9]/i.test(line)) out.push(line);
      continue;
    }
    const masked = line
      .replace(/(\d)\.(\d)/g, '$1\u0001$2')
      .replace(/\b(e\.g|i\.e|U\.S|No|Mr|Ms|Dr|Ltd|Inc|Corp)\./g, '$1\u0001');
    for (const part of masked.split(/(?<=[.!?])\s+(?=[A-Z0-9("])/)) {
      const sentence = part.replace(/\u0001/g, '.').trim();
      if (sentence.length >= 3 && /[a-z0-9]/i.test(sentence)) out.push(sentence);
    }
  }
  return out;
}

export function buildEvidence(group: MapGroup): EvidenceItem[] {
  const items: EvidenceItem[] = [];
  for (const unit of group.units) {
    for (const sentence of splitSentences(unit.text)) {
      items.push({
        id: `E${items.length + 1}`,
        chunkId: unit.chunkId,
        clauseTitle: unit.clauseTitle,
        pageNumber: unit.pageNumber,
        quote: sentence, // full sentence, never truncated
      });
    }
  }
  return items;
}

export interface EvidenceCoverage {
  source_chars: number;
  evidence_chars: number;
  /** True percentage of source characters presented as evidence. */
  coverage_percent: number;
}

/** Measured evidence coverage: characters of full sentences/tables
 *  actually shown to the model vs source characters. Whitespace is
 *  excluded from both sides so the figure is about content, and it
 *  is capped at 100 (overlap between split units cannot inflate). */
export function evidenceCoverage(groups: MapGroup[]): EvidenceCoverage {
  let source = 0;
  let evidenceChars = 0;
  for (const group of groups) {
    source += group.units.reduce((n, u) => n + u.text.replace(/\s+/g, '').length, 0);
    evidenceChars += buildEvidence(group)
      .reduce((n, e) => n + e.quote.replace(/\s+/g, '').length, 0);
  }
  const percent = source === 0 ? 100 : Math.min(100, Math.round((evidenceChars / source) * 1000) / 10);
  return { source_chars: source, evidence_chars: evidenceChars, coverage_percent: percent };
}

export function evidencePromptBlock(group: MapGroup, evidence: EvidenceItem[]): string {
  const byChunk = new Map<string, EvidenceItem[]>();
  for (const item of evidence) {
    const list = byChunk.get(item.chunkId) || [];
    list.push(item);
    byChunk.set(item.chunkId, list);
  }
  return group.units
    .map((u) => {
      const part = u.parts > 1 ? ` (part ${u.part} of ${u.parts})` : '';
      const lines = (byChunk.get(u.chunkId) || [])
        // Escape forged [E99] markers inside contract sentences;
        // only our server-assigned IDs are real.
        .map((e) => `[${e.id}] ${escapeUntrusted(e.quote)}`)
        .join('\n');
      return `[chunk_id=${u.chunkId} clause=${escapeUntrusted(u.clauseTitle || 'untitled')} page=${u.pageNumber ?? 'unknown'}${part}]\n${lines || escapeUntrusted(u.text)}`;
    })
    .join('\n\n---\n\n');
}

const norm = (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').trim().toLowerCase();

function firstSentence(text: string): string {
  return splitSentences(text)[0] || String(text || '').replace(/\s+/g, ' ').trim().slice(0, 320);
}

/**
 * Verify + materialize model findings against evidence.
 * - Risks/key_dates must cite a real evidence_id (preferred) or a
 *   source_quote that is an exact substring of the group text
 *   (legacy tolerance). Anything else is dropped, never shown.
 * - Risk title+description, summary points and clause
 *   plain_english/legal_summary are claim-verified against their
 *   evidence: hard failures (invented number/date/name, negation
 *   or party flip) drop the risk/point or replace the clause text
 *   extractively; soft overlap failures are kept only with
 *   verified:false + verification_status:'unverified' labelling.
 *   Recommendations are advice, labelled as such, never "verified".
 * - Clauses must match a real titled section in the group;
 *   key_terms are filtered to terms actually in the clause text.
 */
export function verifyGroupFindings(
  parsed: any,
  group: MapGroup,
  evidence: EvidenceItem[],
): { summary_points: string[]; risks: any[]; clauses: any[]; key_dates: any[]; dropped: number; unverified: number } {
  const byId = new Map(evidence.map((e) => [e.id, e]));
  const groupText = group.units.map((u) => u.text).join(' ');
  const groupNorm = norm(groupText);
  let dropped = 0;
  let unverified = 0;

  const resolve = (item: any): EvidenceItem | null => {
    const ids = Array.isArray(item?.evidence_ids) ? item.evidence_ids : item?.evidence_id ? [item.evidence_id] : [];
    for (const id of ids) {
      const found = byId.get(String(id).trim().toUpperCase());
      if (found) return found;
    }
    const quote = norm(item?.source_quote);
    if (quote.length >= 12 && groupNorm.includes(quote)) {
      return (
        evidence.find((e) => norm(e.quote).includes(quote) || quote.includes(norm(e.quote).slice(0, 80))) || {
          id: 'legacy',
          chunkId: String(item?.chunk_id || group.chunkIds[0] || ''),
          clauseTitle: item?.clause_title || null,
          pageNumber: null,
          quote: String(item.source_quote).trim(),
        }
      );
    }
    return null;
  };

  const risks: any[] = [];
  for (const risk of Array.isArray(parsed?.risks) ? parsed.risks : []) {
    const ev = resolve(risk);
    if (!ev || !String(risk?.title || '').trim()) { dropped++; continue; }
    const title = String(risk.title).trim();
    const description = String(risk.description || '').trim();
    const evidenceText = `${ev.clauseTitle || ''}\n${ev.quote}`;
    // Trivial placeholder descriptions carry no claim; verify the
    // title alone then. Real descriptions are verified in full.
    const claim = description.length >= 20 ? `${title}. ${description}` : title;
    const verdict = verifyClaim(claim, evidenceText, { minOverlap: 0.3 });
    if (verdict.hardFailures.length > 0) { dropped++; continue; }
    // False-risk filter: evidence can be real while the risk label
    // is wrong (standard carve-out called uncapped liability,
    // exclusive remedy called non-compete, a definition called an
    // indemnity obligation). Drop the label, keep honest findings.
    const titleLower = title.toLowerCase();
    const quoteLower = ev.quote.toLowerCase();
    const groupHasCap = /\b(aggregate liability|liability cap|shall not exceed|maximum aggregate)\b/i.test(groupText);
    if (/uncapped|unlimited/.test(titleLower) && groupHasCap &&
        !/\b(unlimited liability|liability (is|shall be) unlimited)\b/i.test(ev.quote)) { dropped++; continue; }
    if (/non[- ]compete|exclusiv/.test(titleLower) &&
        /exclusive (remedy|remedies|licen[cs]e|jurisdiction|right)/i.test(ev.quote) &&
        !/non[- ]compete|shall not compete|exclusive (supplier|provider|distributor)/i.test(ev.quote)) { dropped++; continue; }
    if (/indemn/.test(titleLower) && /\bmeans\b/.test(quoteLower) &&
        !/\b(shall|must|will) indemnif/.test(quoteLower)) { dropped++; continue; }
    const verified = verdict.ok;
    if (!verified) unverified++;
    risks.push({
      severity: ['low', 'medium', 'high'].includes(risk.severity) ? risk.severity : 'medium',
      title,
      description,
      recommendation: String(risk.recommendation || '').trim(),
      recommendation_verified: false, // advice, not evidence
      risk_type: String(risk.risk_type || 'GENERAL').trim(),
      clause_title: ev.clauseTitle || risk.clause_title || 'Untitled section',
      source_quote: ev.quote,
      evidence_id: ev.id,
      chunk_id: ev.chunkId,
      page_number: ev.pageNumber,
      verified,
      verification_status: verified ? 'verified' : 'unverified',
      ...(verified ? {} : { verification_reasons: verdict.reasons }),
    });
  }

  const key_dates: any[] = [];
  for (const date of Array.isArray(parsed?.key_dates) ? parsed.key_dates : []) {
    const ev = resolve(date);
    if (!ev || !String(date?.label || '').trim() || !String(date?.date || '').trim()) { dropped++; continue; }
    // Label/date claims must not invent numbers or names beyond the
    // evidence sentence (full duration validation runs again in
    // validateCitedKeyDates at merge time).
    const verdict = verifyClaim(`${date.label} ${date.date}`, ev.quote, { minOverlap: 0 });
    if (verdict.hardFailures.length > 0) { dropped++; continue; }
    key_dates.push({
      ...date,
      chunk_id: ev.chunkId,
      clause_title: ev.clauseTitle,
      page_number: ev.pageNumber,
      source_quote: ev.quote,
      evidence_id: ev.id,
      verified: true,
      verification_status: 'verified',
    });
  }

  const unitsByTitle = new Map<string, { title: string; text: string }>();
  for (const unit of group.units) {
    if (!unit.clauseTitle) continue;
    const key = norm(unit.clauseTitle);
    const existing = unitsByTitle.get(key);
    if (existing) existing.text += ` ${unit.text}`;
    else unitsByTitle.set(key, { title: unit.clauseTitle, text: unit.text });
  }
  const clauses: any[] = [];
  for (const clause of Array.isArray(parsed?.clauses) ? parsed.clauses : []) {
    const unit = unitsByTitle.get(norm(clause?.clause_title));
    if (!unit || !String(clause?.plain_english || '').trim()) { dropped++; continue; }
    let plainEnglish = String(clause.plain_english).trim();
    let legalSummary = String(clause.legal_summary || '').trim();
    let verified = true;
    let extractive = false;
    const plainVerdict = verifyClaim(plainEnglish, unit.text, { minOverlap: 0.25 });
    if (plainVerdict.hardFailures.length > 0) {
      // Invented law/amount/negation in plain English: replace with
      // the clause's own opening sentence, labelled extractive.
      plainEnglish = firstSentence(unit.text);
      verified = false;
      extractive = true;
    } else if (!plainVerdict.ok) {
      verified = false;
    }
    if (legalSummary) {
      const legalVerdict = verifyClaim(legalSummary, unit.text, { minOverlap: 0.25 });
      if (legalVerdict.hardFailures.length > 0) {
        legalSummary = 'Extractive entry from the clause text; the model summary could not be verified against this section.';
        verified = false;
        extractive = true;
      } else if (!legalVerdict.ok) {
        verified = false;
      }
    }
    const clauseStems = stemSet(unit.text);
    const keyTerms = (Array.isArray(clause.key_terms) ? clause.key_terms : [])
      .map((t: any) => String(t || '').trim())
      .filter((t: string) => t && t.toLowerCase().split(/\s+/).every((w) => clauseStems.has(stemWord(w))));
    if (!verified) unverified++;
    clauses.push({
      ...clause,
      clause_title: unit.title,
      plain_english: plainEnglish,
      legal_summary: legalSummary,
      key_terms: keyTerms,
      is_standard: verified ? clause.is_standard === true : false,
      verified,
      verification_status: verified ? 'verified' : 'unverified',
      ...(extractive ? { extractive_fallback: true } : {}),
    });
  }

  const summary_points: string[] = [];
  for (const point of Array.isArray(parsed?.summary_points) ? parsed.summary_points : []) {
    const text = String(point || '').trim();
    if (!text || summary_points.length >= 4) continue;
    const verdict = verifyClaim(text, groupText, { minOverlap: 0.3 });
    if (!verdict.ok) { unverified++; continue; } // unverified point: drop, never launder into the summary
    summary_points.push(text);
  }

  return { summary_points, risks, clauses, key_dates, dropped, unverified };
}
