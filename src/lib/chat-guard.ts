/**
 * Chat request validation.
 *
 * Brutal test: an oversized latest question was silently filtered
 * out of the history array, so the route re-answered the PREVIOUS
 * question. The latest message is now validated explicitly and an
 * oversized question is an honest 400, never a silent substitution.
 */
export const MAX_QUESTION_CHARS = 8000;
export const CHAT_HISTORY_LIMIT = 200;

export interface ChatMessageInput {
  role: 'user' | 'assistant';
  content: string;
}

export type ChatValidation =
  | { ok: true; messages: ChatMessageInput[]; question: string }
  | { ok: false; error: string; status: number };

export function validateChatMessages(raw: unknown): ChatValidation {
  const rawMessages = Array.isArray(raw) ? raw : [];
  if (rawMessages.length === 0) {
    return { ok: false, error: 'Messages are required', status: 400 };
  }
  const latest = rawMessages[rawMessages.length - 1] as any;
  if (!latest || latest.role !== 'user' || typeof latest.content !== 'string' || !latest.content.trim()) {
    return { ok: false, error: 'Messages are required', status: 400 };
  }
  if (latest.content.length > MAX_QUESTION_CHARS) {
    return {
      ok: false,
      error: `Question is too long (maximum ${MAX_QUESTION_CHARS.toLocaleString('en-US')} characters). Please shorten it and ask again.`,
      status: 400,
    };
  }
  // Client history is untrusted: only user/assistant turns, capped
  // length, string content. Fabricated system turns never reach
  // the LLM. The validated latest question is always last.
  const history = rawMessages
    .slice(0, -1)
    .filter((m: any) => (m?.role === 'user' || m?.role === 'assistant') &&
      typeof m?.content === 'string' && m.content.length <= MAX_QUESTION_CHARS)
    .slice(-11) as ChatMessageInput[];
  const messages = [...history, { role: 'user' as const, content: latest.content }];
  return { ok: true, messages, question: latest.content };
}

/** Latest-N history: query newest-first, present oldest-first. */
export function latestFirstToChronological<T>(rows: T[]): T[] {
  return [...rows].reverse();
}
