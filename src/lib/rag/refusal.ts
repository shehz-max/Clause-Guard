import type { ChunkMatch } from './hybrid-search';

/**
 * Checked-sections refusal (P0 audit fix).
 *
 * A refusal must show its work: which sections were actually checked
 * before the relevance gate rejected them, and the nearest retrieved
 * clause, so the user can tell a near-miss from a true absence. The
 * nearest clause is cited as [1] and persisted with the message, so
 * clicking it jumps to the exact chunk like any other citation.
 */

export interface CheckedSection {
  clause_title: string | null;
  page_number: number | null;
  chunk_index: number;
}

export function toCheckedSections(chunks: ChunkMatch[]): CheckedSection[] {
  const seen = new Set<string>();
  const sections: CheckedSection[] = [];
  for (const c of chunks) {
    const key = `${c.clause_title ?? ''}|${c.page_number ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    sections.push({
      clause_title: c.clause_title,
      page_number: c.page_number ?? null,
      chunk_index: c.chunk_index,
    });
  }
  return sections;
}

function sectionLabel(section: CheckedSection): string {
  const title = section.clause_title?.trim();
  const base = title
    ? title.length > 80
      ? `${title.slice(0, 77)}…`
      : title
    : `Untitled section ${section.chunk_index + 1}`;
  return section.page_number ? `${base} (page ${section.page_number})` : base;
}

/**
 * Build the refusal text. `closest` is the nearest retrieved chunk
 * (null when retrieval returned nothing at all); when present the text
 * cites it as [1], and the caller must persist/return that citation.
 */
export function buildRefusalText(
  checked: CheckedSection[],
  closest: ChunkMatch | null,
): string {
  const lines = [
    'NOT IN DOCUMENT: this contract does not contain information that answers that question.',
  ];

  const labels: string[] = [];
  for (const section of checked) {
    const label = sectionLabel(section);
    if (!labels.includes(label)) labels.push(label);
  }
  if (labels.length > 0) {
    lines.push(`Sections checked: ${labels.slice(0, 5).join('; ')}.`);
  } else {
    lines.push('The full document was searched and no section matched the question.');
  }

  if (closest) {
    const label = sectionLabel({
      clause_title: closest.clause_title,
      page_number: closest.page_number ?? null,
      chunk_index: closest.chunk_index,
    });
    lines.push(
      `The nearest clause is ${label} [1], but it does not contain the answer.`,
    );
  }

  return lines.join('\n');
}
