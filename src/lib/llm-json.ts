/**
 * Parse JSON from an LLM response. Reasoning models (gpt-oss) may wrap
 * the payload in prose or markdown fences; extract the outermost
 * array/object instead of failing the whole pipeline on a preamble.
 * Throws when no JSON payload is present, so callers keep their
 * fail-closed behaviour.
 */
export function parseLlmJson<T>(text: string): T {
  const cleaned = text.replace(/```json/g, '').replace(/```/g, '').trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const starts = [cleaned.indexOf('['), cleaned.indexOf('{')].filter((i) => i >= 0);
    if (starts.length === 0) throw new Error('No JSON payload in LLM response');
    const start = Math.min(...starts);
    const end = Math.max(cleaned.lastIndexOf(']'), cleaned.lastIndexOf('}'));
    if (end <= start) throw new Error('No JSON payload in LLM response');
    return JSON.parse(cleaned.slice(start, end + 1)) as T;
  }
}
