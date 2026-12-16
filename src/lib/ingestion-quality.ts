import { createHash } from 'node:crypto';

export interface IngestionReport { characters: number; pages: number; lowTextPages: number[]; clauseHeadings: number; tableRows: number; warnings: string[] }
export function assessIngestion(text: string, pages: {text:string;pageNumber:number}[] = [], extraWarnings: string[] = []): IngestionReport {
  const lowTextPages = pages.filter(p => p.text.trim().length < 80).map(p => p.pageNumber);
  const clauseHeadings = text.split("\n").filter(l => /^\s*(article|clause|section|schedule|annex|appendix)?\s*\d+(\.\d+)*[.):\s]/i.test(l.trim())).length;
  const tableRows = text.split("\n").filter(l => (l.match(/\|/g)||[]).length >= 2 || l.includes("\t")).length;
  const warnings: string[] = [...extraWarnings];
  if (lowTextPages.length) warnings.push(`Low extracted text on page(s) ${lowTextPages.join(", ")}; these may be scanned images and need OCR before relying on answers.`);
  if (!clauseHeadings) warnings.push("No numbered clause headings were detected; citations will use section text rather than clause numbers.");
  return { characters: text.trim().length, pages: pages.length, lowTextPages, clauseHeadings, tableRows, warnings };
}

/**
 * Duplicate identity is the extracted text, normalized so that
 * filename, case, spacing and unicode-form differences cannot
 * bypass it (brutal test: rename/case/space bypasses). The same
 * contract uploaded as PDF and as DOCX hashes identically when the
 * extracted text matches.
 */
export function normalizeForDuplicate(text: string): string {
  return text
    .normalize('NFKC')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function contentHash(text: string): string {
  return createHash('sha256').update(normalizeForDuplicate(text), 'utf8').digest('hex');
}
