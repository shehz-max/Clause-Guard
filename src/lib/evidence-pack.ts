export interface EvidenceMessage { role: string; content: string; createdAt?: string | Date }
export interface EvidenceCitation { index: number; clause_title?: string | null; page_number?: number | null; excerpt?: string | null }
export function isRefusal(content: string): boolean {
  return /^NOT IN DOCUMENT\b/i.test(content.trim()) || /not present in the provided contract/i.test(content) || /could not search this contract/i.test(content);
}
export function buildEvidencePack(input: { documentName: string; exportedAt: Date; messages: EvidenceMessage[]; citationsByMessage: Record<string, EvidenceCitation[]> & Map<string, EvidenceCitation[]> | Record<string, EvidenceCitation[]>; messageIds?: string[] }): string {
  const lines = ["ClauseGuard evidence pack", `Document: ${input.documentName}`, `Exported: ${input.exportedAt.toISOString()}`, "", "This pack records questions, answers, refusals and the exact cited clause excerpts available in the workspace. It is not legal advice.", ""];
  let q = 0;
  input.messages.forEach((m, i) => {
    if (m.role === "user") { q++; lines.push(`Question ${q}`, m.content, ""); return; }
    if (m.role !== "assistant") return;
    lines.push(isRefusal(m.content) ? `Answer ${Math.max(q,1)} — REFUSAL` : `Answer ${Math.max(q,1)}`, m.content, "");
    const id = input.messageIds?.[i];
    const cites = id ? (input.citationsByMessage as Record<string, EvidenceCitation[]>)[id] || [] : [];
    if (cites.length) {
      lines.push("Cited sources:");
      for (const c of cites) {
        lines.push(`[${c.index + 1}] ${c.clause_title || "Source clause"}${c.page_number ? ` — page ${c.page_number}` : ""}`);
        if (c.excerpt) lines.push(`"${c.excerpt.trim()}"`);
      }
      lines.push("");
    } else if (!isRefusal(m.content)) lines.push("Cited sources: none recorded for this answer.", "");
  });
  return lines.join("\n");
}
