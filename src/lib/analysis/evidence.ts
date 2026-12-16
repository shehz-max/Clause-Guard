import type { MapGroup } from './map-reduce';

/**
 * Evidence-ID extraction (best-backend architecture).
 *
 * The model never writes quotes. Each sentence of the group is
 * pre-segmented server-side with a stable ID (E1, E2, ...); the
 * model returns evidence_ids only, and the server materializes the
 * exact quote, clause title, chunk id and page from source text.
 * This kills quote hallucination, makes every risk/date verifiable
 * by construction, and cuts output tokens (the old free-text
 * quotes were a major cause of JSON truncation -> group failure).
 */

export interface EvidenceItem {
  id: string;
  chunkId: string;
  clauseTitle: string | null;
  pageNumber: number | null;
  quote: string;
}

const MAX_EVIDENCE_CHARS = 360;

export function splitSentences(text: string): string[] {
  return text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.;])\s+(?=[A-Z0-9(])/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 20);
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
        quote: sentence.length <= MAX_EVIDENCE_CHARS ? sentence : sentence.slice(0, MAX_EVIDENCE_CHARS).trim(),
      });
    }
  }
  return items;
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
        .map((e) => `[${e.id}] ${e.quote}`)
        .join('\n');
      return `[chunk_id=${u.chunkId} clause=${u.clauseTitle || 'untitled'} page=${u.pageNumber ?? 'unknown'}${part}]\n${lines || u.text.slice(0, 2000)}`;
    })
    .join('\n\n---\n\n');
}

const norm = (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').trim().toLowerCase();

/**
 * Verify + materialize model findings against evidence.
 * - Risks/key_dates must cite a real evidence_id (preferred) or a
 *   source_quote that is an exact substring of the group text
 *   (legacy tolerance). Anything else is dropped, never shown.
 * - Clauses must match a real titled section in the group.
 */
export function verifyGroupFindings(
  parsed: any,
  group: MapGroup,
  evidence: EvidenceItem[],
): { summary_points: string[]; risks: any[]; clauses: any[]; key_dates: any[]; dropped: number } {
  const byId = new Map(evidence.map((e) => [e.id, e]));
  const groupText = norm(group.units.map((u) => u.text).join(' '));
  let dropped = 0;

  const resolve = (item: any): EvidenceItem | null => {
    const ids = Array.isArray(item?.evidence_ids) ? item.evidence_ids : item?.evidence_id ? [item.evidence_id] : [];
    for (const id of ids) {
      const found = byId.get(String(id).trim().toUpperCase());
      if (found) return found;
    }
    const quote = norm(item?.source_quote);
    if (quote.length >= 20 && groupText.includes(quote)) {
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
    risks.push({
      severity: ['low', 'medium', 'high'].includes(risk.severity) ? risk.severity : 'medium',
      title: String(risk.title).trim(),
      description: String(risk.description || '').trim(),
      recommendation: String(risk.recommendation || '').trim(),
      risk_type: String(risk.risk_type || 'GENERAL').trim(),
      clause_title: ev.clauseTitle || risk.clause_title || 'Untitled section',
      source_quote: ev.quote,
      evidence_id: ev.id,
      chunk_id: ev.chunkId,
      page_number: ev.pageNumber,
      verified: true,
    });
  }

  const key_dates: any[] = [];
  for (const date of Array.isArray(parsed?.key_dates) ? parsed.key_dates : []) {
    const ev = resolve(date);
    if (!ev || !String(date?.label || '').trim() || !String(date?.date || '').trim()) { dropped++; continue; }
    key_dates.push({
      ...date,
      chunk_id: ev.chunkId,
      clause_title: ev.clauseTitle,
      page_number: ev.pageNumber,
      source_quote: ev.quote,
      evidence_id: ev.id,
      verified: true,
    });
  }

  const realTitles = new Map(
    group.units.filter((u) => u.clauseTitle).map((u) => [norm(u.clauseTitle), u.clauseTitle as string]),
  );
  const clauses: any[] = [];
  for (const clause of Array.isArray(parsed?.clauses) ? parsed.clauses : []) {
    const title = realTitles.get(norm(clause?.clause_title));
    if (!title || !String(clause?.plain_english || '').trim()) { dropped++; continue; }
    clauses.push({ ...clause, clause_title: title });
  }

  return {
    summary_points: (Array.isArray(parsed?.summary_points) ? parsed.summary_points : [])
      .map((p: any) => String(p || '').trim())
      .filter(Boolean)
      .slice(0, 4),
    risks,
    clauses,
    key_dates,
    dropped,
  };
}
