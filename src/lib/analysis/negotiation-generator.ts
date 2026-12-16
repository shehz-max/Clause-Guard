import { generateText } from 'ai';
import { parseLlmJson } from '../llm-json';
import { models } from '../groq';
import { ANALYSIS_LIMITS, selectRiskChunks } from './coverage';

export interface NegotiationSuggestion {
  risk_id: number;
  original_text: string;
  suggested_replacement: string;
  explanation: string;
  justification: string;
  industry_precedent?: string;
  redline_version?: string;
  what_to_say?: string;
}

export interface RiskWithNegotiation {
  // Original risk data
  severity: 'low' | 'medium' | 'high';
  title: string;
  description: string;
  recommendation: string;
  confidence: number;
  reasoning?: string;
  risk_type?: string;
  
  // New negotiation data
  negotiation?: {
    original_text: string;
    suggested_replacement: string;
    explanation: string;
    justification: string;
    industry_precedent?: string;
    what_to_say?: string; // What to tell the other party
  };
}

export async function generateNegotiationLanguage(
  risks: any[],
  chunks: any[]
): Promise<RiskWithNegotiation[]> {
  if (risks.length === 0) return [];
  
  // Get the risk text to help AI understand context
  const risksContext = risks.map((r, i) => 
    `[Risk ${i + 1}]: ${r.title} - ${r.description}`
  ).join('\n');

  // Get relevant contract text (around risky areas if possible)
  const relevantText = selectRiskChunks(chunks, ANALYSIS_LIMITS.negotiationChunks).map((c: any) => String(c.content || '').slice(0, 800)).join('\n');

  const prompt = `You are an expert contract negotiator helping one party renegotiate unfavorable terms.

Given the identified risks in this contract, generate specific replacement language that:
1. Addresses the concern in the risk
2. Is acceptable to both parties (reasonable)
3. Is clearly a draft for counsel review, not legal advice
4. Protects your client's interests

For each risk, provide:
- original_text: The problematic clause text (from the contract)
- suggested_replacement: Exact replacement language (ready to paste into contract)
- explanation: Why this replacement addresses the risk
- justification: The practical reason for requesting this change, based only on the identified risk
- what_to_say: A professional sentence you can say to the other party to request this change

Output as JSON array with keys: original_text, suggested_replacement, explanation, justification, what_to_say. Do not claim industry standards, precedent, enforceability or legal effect.
If a risk doesn't need negotiation language (already good), return null for that item.

RISKS IDENTIFIED:
${risksContext}

CONTRACT TEXT (relevant excerpts):
${relevantText}
`;

  try {
    const { text } = await generateText({
      model: models.quality, // Use better model for this
      prompt: prompt,
      maxTokens: 900,
    });
    
    let negotiations = parseLlmJson(text) as NegotiationSuggestion[];
    
    if (!Array.isArray(negotiations)) return risks.map(r => ({ ...r }));
    
    // Match negotiations to risks by index
    const risksWithNegotiation: RiskWithNegotiation[] = risks.map((risk, index) => {
      const negotiation = negotiations[index] || negotiations.find((n: any) => 
        n && n.original_text && risk.description.toLowerCase().includes(n.original_text.toLowerCase().slice(0, 50))
      );
      
      const norm = (v:string) => v.replace(/\s+/g,' ').trim().toLowerCase();
      const originalVerified = !!negotiation?.original_text && chunks.some((c:any) => norm(c.content || '').includes(norm(negotiation.original_text).slice(0, 160)));
      return {
        ...risk,
        negotiation: negotiation && originalVerified ? {
          original_text: negotiation.original_text || risk.description,
          suggested_replacement: negotiation.suggested_replacement || risk.recommendation,
          explanation: negotiation.explanation || '',
          justification: negotiation.justification || '',
          what_to_say: negotiation.what_to_say,
        } : undefined
      };
    });
    
    return risksWithNegotiation;
  } catch (err) {
    console.error('Error generating negotiation language:', err);
    // Return risks without negotiation data on failure
    return risks.map(r => ({ ...r }));
  }
}

// Generate a single negotiation for a specific risk
export async function generateSingleNegotiation(
  risk: any,
  contractContext: string
): Promise<NegotiationSuggestion | null> {
  const prompt = `You are an expert contract negotiator.

For this specific risk, generate exact replacement language that addresses the concern:

RISK: ${risk.title}
DESCRIPTION: ${risk.description}
RECOMMENDATION: ${risk.recommendation}

CONTRACT CONTEXT:
${contractContext.slice(0, 5000)}

Provide:
1. suggested_replacement: Exact text to replace the problematic clause
2. explanation: Why this addresses the risk
3. justification: The reasoning to give the other party
5. what_to_say: A professional sentence to request this change

Output as JSON with suggested_replacement, explanation, justification and what_to_say only. No markdown. Do not claim industry standards, precedent, enforceability or legal effect.`;

  try {
    const { text } = await generateText({
      model: models.quality,
      prompt: prompt,
    });
    
    return parseLlmJson(text) as NegotiationSuggestion;
  } catch (err) {
    console.error('Error generating single negotiation:', err);
    return null;
  }
}

// Generate "redline" version of clause (with strikethrough and additions)
export function generateRedlineText(
  original: string,
  replacement: string
): string {
  // Simple redline format for display purposes
  return `[ORIGINAL - DELETE]: ${original}\n\n[REPLACEMENT - ADD]: ${replacement}`;
}