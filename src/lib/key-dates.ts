import type { KeyDate } from './analysis/deadline-extractor';

const norm = (v: string) => v.replace(/\s+/g, ' ').trim().toLowerCase();
const MONTHS: Record<string, string> = { january:'01', february:'02', march:'03', april:'04', may:'05', june:'06', july:'07', august:'08', september:'09', october:'10', november:'11', december:'12', jan:'01', feb:'02', mar:'03', apr:'04', jun:'06', jul:'07', aug:'08', sep:'09', sept:'09', oct:'10', nov:'11', dec:'12' };

function absoluteDateInQuote(date: string, quote: string): boolean {
  const q = norm(quote);
  if (q.includes(date)) return true;
  const [year, month, day] = date.split('-');
  const monthName = Object.entries(MONTHS).find(([, v]) => v === month && v.length === 2)?.[0];
  const dayNum = String(Number(day));
  return !!monthName && q.includes(year) && (q.includes(`${monthName} ${dayNum}`) || q.includes(`${dayNum} ${monthName}`));
}

function urgencyFor(type: string, date: string): KeyDate['urgency'] {
  if (type !== 'absolute') return 'medium'; // relative obligations need a trigger date
  const days = Math.ceil((new Date(`${date}T00:00:00Z`).getTime() - Date.now()) / 86400000);
  if (days <= 90) return 'high';
  if (days <= 180) return 'medium';
  return 'low';
}

export function validateCitedKeyDates(raw: any[], chunks: any[]): KeyDate[] {
  const seen = new Set<string>();
  return raw.flatMap((d) => {
    const chunk = chunks.find(c => c.id === d.chunk_id);
    if (!chunk || typeof d.source_quote !== 'string' || d.source_quote.trim().length < 12) return [];
    const quote = d.source_quote.trim();
    if (!norm(chunk.content || '').includes(norm(quote))) return [];
    if (!['absolute','relative'].includes(d.type) || !['expiry','renewal','payment','notice','milestone','other'].includes(d.category)) return [];
    const date = String(d.date || '').trim();
    if (!date) return [];
    if (d.type === 'absolute') {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00Z`))) return [];
      if (!absoluteDateInQuote(date, quote)) return [];
    } else {
      // A relative obligation must state its duration/trigger in the quote.
      const duration = date.match(/\b(\d+)\s*(day|week|month|year)s?\b/i);
      if (!duration || !norm(quote).includes(`${duration[1]} ${duration[2].toLowerCase()}`)) return [];
    }
    const key = `${norm(String(d.label || ''))}|${norm(date)}|${chunk.id}`;
    if (seen.has(key)) return [];
    seen.add(key);
    return [{ label: String(d.label || 'Key date').trim(), date, type: d.type, category: d.category, urgency: urgencyFor(d.type, date), source_quote: quote, chunk_id: chunk.id, clause_title: chunk.clause_title ?? null, page_number: chunk.page_number ?? null }];
  });
}
