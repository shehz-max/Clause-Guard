// LLM output often contains markdown (**bold**, *italic*, `code`, # headings)
// but the UI renders plain text, so raw asterisks leaked to users.
// stripMarkdown removes the markers while keeping the words and citation
// markers like [1] intact.
export function stripMarkdown(text: string): string {
  if (!text) return text;
  return text
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/(^|[^*])\*([^*\n]+)\*/g, "$1$2")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*/g, "");
}
export function pageLabel(count: number): string {
  return `${count} ${count === 1 ? "page" : "pages"}`;
}
