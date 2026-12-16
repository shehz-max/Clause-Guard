import { generateText } from 'ai';
import { parseLlmJson } from '../llm-json';
import { models, estimateTokens, withGroqFastBudget } from '../groq';
import { INJECTION_RULE, wrapUntrusted, timeoutSignal } from '../prompt-guard.ts';
import { verifyClaim } from '../claim-verify.ts';
import { originalTextVerified } from './map-reduce';
export { originalTextVerified } from './map-reduce';

/**
 * Negotiation language, batched + verified (brutal-test fix).
 * All risks used to go into ONE prompt with a 900-token output cap
 * (truncation on any real contract), risk text and contract
 * excerpts raw (second-order injection), original_text "verified"
 * by its first 160 chars, and suggested_replacement free to invent
 * amounts/governing law. Now: batches of 3 risks, each with its
 * own evidence quote/chunk as context, UNTRUSTED delimiters,
 * temperature 0, abort timeout, full original_text substring
 * check, and replacement terms that are not in the evidence are
 * labelled unverified on the suggestion itself.
 */

export interface NegotiationSuggestion {
  risk_id: number;
  original_text: string;
  suggested_replacement: string;
  explanation: string;
  justification: string;
  industry_precedent?: string;
  redline_version?: string;
  what_to_say?: string;
  verified?: boolean;
  unverified_terms?: string[];
}

export interface RiskWithNegotiation {
  severity: 'low' | 'medium' | 'high';
  title: string;
  description: string;
  recommendation: string;
  confidence: number;
  reasoning?: string;
  risk_type?: string;
  negotiation?: {
    original_text: string;
    suggested_replacement: string;
    explanation: string;
    justification: string;
    industry_precedent?: string;
    what_to_say?: string;
    verified: boolean;
    unverified_terms: string[];
  };
}

export const NEGOTIATION_BATCH_SIZE = 3;
const NEGOTIATION_TIMEOUT_MS = 30000;

async function negotiateBatch(
  batch: { risk: any; index: number }[],
  chunks: any[],
  signal?: AbortSignal,
): Promise<Map<number, any>> {
  const risksContext = batch.map(({ risk, index }) =>
    `[Risk ${index + 1}] ${risk.title} - ${risk.description}\nEvidence quote: ${risk.source_quote || '(none)'}`,
  ).join('\n\n');
  // Context is each risk's OWN chunk (by chunk_id), not a generic
  // top-6 slice that might not contain the risk's clause at all.
  const contextParts: string[] = [];
  for (const { risk } of batch) {
    const own = risk.chunk_id ? chunks.find((c: any) => c.id === risk.chunk_id) : null;
    if (own) contextParts.push(String(own.content || '').slice(0, 2400));
    else if (risk.source_quote) contextParts.push(String(risk.source_quote));
  }
  const relevantText = [...new Set(contextParts)].join('\n\n').slice(0, 7200);

  const prompt = `You are an expert contract negotiator helping one party renegotiate unfavorable terms.

${INJECTION_RULE}

Given the identified risks in this contract, generate specific replacement language that:
1. Addresses the concern in the risk
2. Is acceptable to both parties (reasonable)
3. Is clearly a draft for counsel review, not legal advice
4. Protects your client's interests
Do not introduce amounts, dates, governing law or party names that are not in the risk evidence; if a figure must be proposed, mark it as [PROPOSED] in the replacement.

For each risk, provide:
- risk_id: the [Risk N] number
- original_text: The problematic clause text, copied exactly from the contract evidence
- suggested_replacement: Exact replacement language (ready to paste into contract)
- explanation: Why this replacement addresses the risk
- justification: The practical reason for requesting this change, based only on the identified risk
- what_to_say: A professional sentence you can say to the other party to request this change

Output as JSON array with keys: risk_id, original_text, suggested_replacement, explanation, justification, what_to_say. Do not claim industry standards, precedent, enforceability or legal effect.
If a risk doesn't need negotiation language (already good), return null for that item.

RISKS IDENTIFIED:
${wrapUntrusted('RISKS', risksContext)}

CONTRACT TEXT (relevant excerpts):
${wrapUntrusted('CONTRACT', relevantText)}
`;

  const { signal: callSignal, clear } = timeoutSignal(NEGOTIATION_TIMEOUT_MS, signal);
  try {
    const text = await withGroqFastBudget(
      estimateTokens(prompt.length, 900),
      15000,
      callSignal,
      async () => {
        const result = await generateText({
          model: models.fast,
          prompt,
          maxTokens: 900,
          temperature: 0,
          abortSignal: callSignal,
        } as any);
        if (result.finishReason === 'length') throw new Error('Negotiation response truncated (finishReason length)');
        return result.text;
      },
    );
    const negotiations = parseLlmJson<any[]>(text);
    const byIndex = new Map<number, any>();
    if (!Array.isArray(negotiations)) return byIndex;
    negotiations.forEach((n: any, i: number) => {
      if (!n || typeof n !== 'object') return;
      const riskId = Number(n.risk_id);
      const index = Number.isInteger(riskId) && batch.some((b) => b.index === riskId - 1)
        ? riskId - 1
        : batch[i]?.index;
      if (index !== undefined) byIndex.set(index, n);
    });
    return byIndex;
  } finally {
    clear();
  }
}

export async function generateNegotiationLanguage(
  risks: any[],
  chunks: any[],
  signal?: AbortSignal,
): Promise<RiskWithNegotiation[]> {
  if (risks.length === 0) return [];
  const found = new Map<number, any>();
  for (let start = 0; start < risks.length; start += NEGOTIATION_BATCH_SIZE) {
    const batch = risks.slice(start, start + NEGOTIATION_BATCH_SIZE)
      .map((risk, i) => ({ risk, index: start + i }));
    try {
      const batchResult = await negotiateBatch(batch, chunks, signal);
      batchResult.forEach((value, key) => found.set(key, value));
    } catch (err) {
      // One batch failing (429/truncation) must not lose the rest.
      console.error(`[Negotiation] Batch at ${start} failed:`, (err as any)?.message || err);
      if (signal?.aborted) break;
    }
  }

  return risks.map((risk, index) => {
    const negotiation = found.get(index);
    if (!negotiation || !originalTextVerified(negotiation.original_text || '', chunks)) {
      return { ...risk };
    }
    const replacement = String(negotiation.suggested_replacement || risk.recommendation || '');
    const evidenceText = `${risk.title} ${risk.description} ${risk.source_quote || ''} ${negotiation.original_text}`;
    const verdict = verifyClaim(replacement, evidenceText, { minOverlap: 0 });
    return {
      ...risk,
      negotiation: {
        original_text: negotiation.original_text,
        suggested_replacement: replacement,
        explanation: negotiation.explanation || '',
        justification: negotiation.justification || '',
        what_to_say: negotiation.what_to_say,
        verified: verdict.hardFailures.length === 0,
        unverified_terms: verdict.hardFailures,
      },
    };
  });
}

// Generate a single negotiation for a specific risk
export async function generateSingleNegotiation(
  risk: any,
  contractContext: string,
  signal?: AbortSignal,
): Promise<NegotiationSuggestion | null> {
  const prompt = `You are an expert contract negotiator.

${INJECTION_RULE}
Do not introduce amounts, dates, governing law or party names that are not in the evidence; mark any proposed figure as [PROPOSED].

For this specific risk, generate exact replacement language that addresses the concern:

RISK AND CONTEXT:
${wrapUntrusted('CONTRACT', `RISK: ${risk.title}\nDESCRIPTION: ${risk.description}\nRECOMMENDATION: ${risk.recommendation}\n\nCONTRACT CONTEXT:\n${contractContext.slice(0, 5000)}`)}

Provide:
1. suggested_replacement: Exact text to replace the problematic clause
2. explanation: Why this addresses the risk
3. justification: The reasoning to give the other party
4. what_to_say: A professional sentence to request this change

Output as JSON with suggested_replacement, explanation, justification and what_to_say only. No markdown. Do not claim industry standards, precedent, enforceability or legal effect.`;

  const { signal: callSignal, clear } = timeoutSignal(NEGOTIATION_TIMEOUT_MS, signal);
  try {
    const text = await withGroqFastBudget(
      estimateTokens(prompt.length, 700),
      15000,
      callSignal,
      async () => {
        const result = await generateText({
          model: models.fast,
          prompt,
          maxTokens: 700,
          temperature: 0,
          abortSignal: callSignal,
        } as any);
        if (result.finishReason === 'length') throw new Error('Negotiation response truncated (finishReason length)');
        return result.text;
      },
    );
    const suggestion = parseLlmJson<NegotiationSuggestion>(text);
    const verdict = verifyClaim(
      String(suggestion.suggested_replacement || ''),
      `${risk.title} ${risk.description} ${contractContext}`,
      { minOverlap: 0 },
    );
    return { ...suggestion, verified: verdict.hardFailures.length === 0, unverified_terms: verdict.hardFailures };
  } catch (err) {
    console.error('Error generating single negotiation:', err);
    return null;
  } finally {
    clear();
  }
}

// Generate "redline" version of clause (with strikethrough and additions)
export function generateRedlineText(
  original: string,
  replacement: string,
): string {
  return `[ORIGINAL - DELETE]: ${original}\n\n[REPLACEMENT - ADD]: ${replacement}`;
}
