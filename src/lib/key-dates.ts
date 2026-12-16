import type { KeyDate } from './analysis/deadline-extractor';
import { extractDates, extractNumbers, verifyClaim } from './claim-verify.ts';

/**
 * Cited key-date validation, format-blind after the brutal test:
 * "ninety (90) days", "90-day notice", spelled "ninety days"
 * (model normalises to 90) and numeric "03/01/2027" were all
 * dropped by exact-substring duration checks. Durations and dates
 * are now compared as normalised values (claim-verify.ts), while
 * the quote-in-chunk and label-invention checks stay fail-closed.
 */

const norm = (v: string) => v.replace(/\s+/g, ' ').trim().toLowerCase();

function urgencyFor(type: string, date: string): KeyDate['urgency'] {
  if (type !== 'absolute') return 'medium'; // relative obligations need a trigger date
  const days = Math.ceil((new Date(`${date}T00:00:00Z`).getTime() - Date.now()) / 86400000);
  if (days <= 90) return 'high';
  if (days <= 180) return 'medium';
  return 'low';
}

const UNIT_ALIASES: Record<string, string> = {
  day: 'day', days: 'day', week: 'week', weeks: 'week',
  month: 'month', months: 'month', year: 'year', years: 'year',
  hour: 'hour', hours: 'hour',
};

/** Durations in text as "value|unit": digits, spelled numbers,
 *  hyphenated ("90-day"), "ninety (90) days", "30 calendar days",
 *  "thirty (30) business days". */
export function extractDurations(text: string): Set<string> {
  const out = new Set<string>();
  const t = ` ${String(text || '').toLowerCase()} `;
  const unitRe = '(business\\s+|calendar\\s+)?(day|days|week|weeks|month|months|year|years|hour|hours)';
  for (const m of t.matchAll(new RegExp(`(\\d+)\\s*-?\\s*${unitRe}\\b`, 'g'))) {
    out.add(`${Number(m[1])}|${UNIT_ALIASES[m[3]]}`);
  }
  // Spelled: find unit words, look back for a spelled number phrase.
  const tokens = t.replace(/[^a-z0-9\s-]/g, ' ').split(/[\s-]+/).filter(Boolean);
  tokens.forEach((token, i) => {
    const unit = UNIT_ALIASES[token];
    if (!unit) return;
    // Window before the unit, skipping business/calendar and "(90)".
    const before = tokens.slice(Math.max(0, i - 6), i).filter((w) => !['business', 'calendar'].includes(w));
    const numbers = extractNumbers(before.join(' '));
    for (const n of numbers) out.add(`${n}|${unit}`);
  });
  return out;
}

export function validateCitedKeyDates(raw: any[], chunks: any[]): KeyDate[] {
  const seen = new Set<string>();
  return raw.flatMap((d) => {
    const chunk = chunks.find((c) => c.id === d.chunk_id);
    if (!chunk || typeof d.source_quote !== 'string' || d.source_quote.trim().length < 8) return [];
    const quote = d.source_quote.trim();
    if (!norm(chunk.content || '').includes(norm(quote))) return [];
    if (!['absolute', 'relative'].includes(d.type)
      || !['expiry', 'renewal', 'payment', 'notice', 'milestone', 'other'].includes(d.category)) return [];
    const date = String(d.date || '').trim();
    if (!date) return [];
    // Label must not invent numbers/names beyond the quote.
    const labelVerdict = verifyClaim(String(d.label || ''), quote, { minOverlap: 0 });
    if (labelVerdict.hardFailures.length > 0) return [];
    if (d.type === 'absolute') {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00Z`))) return [];
      if (!extractDates(quote).has(date)) return [];
    } else {
      const claimed = extractDurations(date);
      const inQuote = extractDurations(quote);
      if (claimed.size === 0 || ![...claimed].some((dur) => inQuote.has(dur))) return [];
    }
    const key = `${norm(String(d.label || ''))}|${norm(date)}|${chunk.id}`;
    if (seen.has(key)) return [];
    seen.add(key);
    return [{
      label: String(d.label || 'Key date').trim(),
      date,
      type: d.type,
      category: d.category,
      urgency: urgencyFor(d.type, date),
      source_quote: quote,
      chunk_id: chunk.id,
      clause_title: chunk.clause_title ?? null,
      page_number: chunk.page_number ?? null,
    }];
  });
}
