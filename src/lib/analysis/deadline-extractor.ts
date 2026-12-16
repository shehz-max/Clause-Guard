import { generateText } from 'ai';
import { INJECTION_RULE, wrapUntrusted, timeoutSignal } from '../prompt-guard.ts';
import { parseLlmJson } from '../llm-json';
import { models } from '../groq';
import { ANALYSIS_LIMITS } from './coverage';
import { validateCitedKeyDates } from '../key-dates';

export interface KeyDate {
  label: string;
  date: string; // ISO format if absolute, plain text if relative e.g. "30 days after signing"
  type: 'absolute' | 'relative';
  category: 'expiry' | 'renewal' | 'payment' | 'notice' | 'milestone' | 'other';
  urgency: 'high' | 'medium' | 'low';
  source_quote: string;
  chunk_id: string;
  clause_title: string | null;
  page_number: number | null;
}

export async function extractKeyDates(chunks: any[]): Promise<KeyDate[]> {
   // Prefilter to date/duration-bearing sentences from EVERY chunk:
   // joining head chunks blew the token budget and missed late-clause
   // notice periods (termination sits near the end of long contracts).
   const DATE_HINT = /(\b\d{1,2}\s+(january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{4}\b|\b\d+\s*(days?|weeks?|months?|years?|hours?)\b|\b(month|year)\s+\d+\b|net\s*\d+|effective date|expiry|renewal|notice period)/i;
   const blocks: string[] = [];
   for (const c of chunks) {
     const sentences = String(c.content || '').split(/(?<=[.;])\s+/).filter((x: string) => DATE_HINT.test(x));
     if (sentences.length) blocks.push(`[chunk_id=${c.id} clause=${c.clause_title || 'untitled'} page=${c.page_number ?? 'unknown'}]\n${sentences.join(' ')}`);
   }
   const textContext = blocks.join('\n\n').slice(0, ANALYSIS_LIMITS.deadlineChars);
   if (!textContext) return [];

  const prompt = `You are a contract date extraction specialist. 

${INJECTION_RULE}
Your task is to identify ALL critical dates, deadlines, and time-sensitive obligations mentioned in this contract.

Extract every important date or time reference including:
- Contract start and end/expiry dates
- Renewal windows and deadlines
- Payment due dates and schedules
- Notice period requirements (e.g. "30 days notice before termination")
- Milestone delivery dates
- Option exercise windows
- Regulatory compliance deadlines

For each date, provide a JSON object with EXACTLY these fields:
- "label": short descriptive name (e.g. "Contract Expiry Date", "Payment Due", "Termination Notice Period")
- "date": the exact date in YYYY-MM-DD format if absolute, or plain English if relative (e.g. "30 days after signing")
- "type": MUST be exactly "absolute" or "relative"
- "category": MUST be one of: "expiry", "renewal", "payment", "notice", "milestone", "other"
- "urgency": MUST be "high" if within 90 days or critical, "medium" if 90-180 days, "low" if further
- "chunk_id": exact chunk_id containing the date
- "source_quote": exact short quote copied from that chunk proving the date/obligation. Never invent or paraphrase the quote.

Respond ONLY with a valid JSON array. No markdown. No explanation. If no dates are found, output [].

CONTRACT TEXT:
${wrapUntrusted('CONTRACT', textContext)}
`;

  try {
    const { text } = await generateText({
      temperature: 0,
      abortSignal: timeoutSignal(30000).signal,
      model: models.fast,
      prompt,
    });
    const dates = parseLlmJson(text) as KeyDate[];
    return Array.isArray(dates) ? validateCitedKeyDates(dates, chunks) : [];
  } catch (err) {
    console.error('Error extracting key dates:', err);
    throw new Error('Key-date extraction failed');
  }
}
