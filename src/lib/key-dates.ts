import type { KeyDate } from './analysis/deadline-extractor';
export function validateCitedKeyDates(raw: any[], chunks: any[]): KeyDate[] {
  const norm = (v: string) => v.replace(/\s+/g, ' ').trim().toLowerCase();
  return raw.flatMap((d) => {
    const chunk = chunks.find(c => c.id === d.chunk_id);
    if (!chunk || typeof d.source_quote !== 'string' || d.source_quote.trim().length < 12) return [];
    if (!norm(chunk.content || '').includes(norm(d.source_quote))) return [];
    if (!['absolute','relative'].includes(d.type) || !['expiry','renewal','payment','notice','milestone','other'].includes(d.category) || !['high','medium','low'].includes(d.urgency)) return [];
    return [{ label: String(d.label || 'Key date'), date: String(d.date || ''), type: d.type, category: d.category, urgency: d.urgency, source_quote: d.source_quote.trim(), chunk_id: chunk.id, clause_title: chunk.clause_title ?? null, page_number: chunk.page_number ?? null }];
  });
}

