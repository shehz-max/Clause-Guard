/**
 * Parse JSON from an LLM response. Reasoning models (gpt-oss) may
 * wrap the payload in prose or markdown fences, and the prose may
 * itself contain brackets ("See [E1] then {...}", CRAG "[true,
 * false] (chunk [0] only)") — the old outermost-bracket slice
 * threw on both, failing whole groups. Now every balanced
 * bracket span is a candidate; the longest parseable one wins
 * (ties go to the later span, where models put the real payload
 * after reasoning). Throws when nothing parses, so callers keep
 * their fail-closed behaviour.
 */
export function parseLlmJson<T>(text: string): T {
  const cleaned = String(text || '').replace(/```json/g, '').replace(/```/g, '').trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch { /* fall through to candidate scan */ }

  const candidates: { value: unknown; length: number; start: number }[] = [];
  for (let i = 0; i < cleaned.length; i++) {
    const open = cleaned[i];
    if (open !== '[' && open !== '{') continue;
    const close = open === '[' ? ']' : '}';
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let j = i; j < cleaned.length; j++) {
      const ch = cleaned[j];
      if (inString) {
        if (escaped) escaped = false;
        else if (ch === '\\') escaped = true;
        else if (ch === '"') inString = false;
        continue;
      }
      if (ch === '"') inString = true;
      else if (ch === open) depth++;
      else if (ch === close) {
        depth--;
        if (depth === 0) {
          const span = cleaned.slice(i, j + 1);
          try {
            candidates.push({ value: JSON.parse(span), length: span.length, start: i });
          } catch { /* not JSON, e.g. [E1] */ }
          break;
        }
      }
    }
  }
  if (candidates.length === 0) throw new Error('No JSON payload in LLM response');
  candidates.sort((a, b) => b.length - a.length || b.start - a.start);
  return candidates[0].value as T;
}
