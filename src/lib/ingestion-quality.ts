export interface IngestionReport { characters: number; pages: number; lowTextPages: number[]; clauseHeadings: number; tableRows: number; warnings: string[] }
export function assessIngestion(text: string, pages: {text:string;pageNumber:number}[] = []): IngestionReport {
  const lowTextPages = pages.filter(p => p.text.trim().length < 80).map(p => p.pageNumber);
  const clauseHeadings = text.split("\n").filter(l => /^\s*(article|clause|section|schedule|annex|appendix)?\s*\d+(\.\d+)*[.):\s]/i.test(l.trim())).length;
  const tableRows = text.split("\n").filter(l => (l.match(/\|/g)||[]).length >= 2 || l.includes("\t")).length;
  const warnings: string[] = [];
  if (lowTextPages.length) warnings.push(`Low extracted text on page(s) ${lowTextPages.join(", ")}; these may be scanned images and need OCR before relying on answers.`);
  if (!clauseHeadings) warnings.push("No numbered clause headings were detected; citations will use section text rather than clause numbers.");
  return { characters: text.trim().length, pages: pages.length, lowTextPages, clauseHeadings, tableRows, warnings };
}
export function normalizeForDuplicate(text: string): string { return text.replace(/\s+/g, " ").trim().toLowerCase(); }
