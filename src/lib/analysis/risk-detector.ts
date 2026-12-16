import { generateText } from 'ai';
import { INJECTION_RULE, wrapUntrusted, timeoutSignal } from '../prompt-guard.ts';
import { parseLlmJson } from '../llm-json';
import { models } from '../groq';
import { ANALYSIS_LIMITS, selectRiskChunks } from './coverage';

export interface IdentifiedRisk {
  severity: 'low' | 'medium' | 'high';
  title: string;
  description: string;
  recommendation: string;
  confidence: number; // 0-100, how confident the AI is in this assessment
  reasoning?: string; // Why the AI flagged this
  risk_type?: string; // Categorization: LIABILITY, TERMINATION, IP, etc.
}

function calculateRiskConfidence(severity: string, hasRecommendation: boolean): number {
  // Base confidence by severity
  const severityScores = {
    high: 88,
    medium: 75,
    low: 65
  };
  
  let baseScore = severityScores[severity as keyof typeof severityScores] || 70;
  
  // Boost for having clear recommendation
  if (hasRecommendation) {
    baseScore += 8;
  }
  
  // Cap at 99 (never 100 to maintain honesty)
  return Math.min(baseScore, 99);
}

function generateRiskReasoning(risk: any): string {
  const severityContext = {
    high: "This clause poses significant legal or financial exposure that requires immediate attention",
    medium: "This clause contains terms that may need negotiation before agreement",
    low: "This clause has minor concerns worth noting for future reference"
  };
  
  return severityContext[risk.severity as keyof typeof severityContext] || "Standard risk assessment completed";
}

function categorizeRiskType(content: string): string {
  const content_lower = content.toLowerCase();
  
  if (content_lower.includes('indemnif') || content_lower.includes('hold harmless')) return 'INDEMNIFICATION';
  if (content_lower.includes('limit') && content_lower.includes('liability')) return 'LIABILITY';
  if (content_lower.includes('terminat') || content_lower.includes('cancel')) return 'TERMINATION';
  if (content_lower.includes('intellectual') || content_lower.includes('ip') || content_lower.includes('patent')) return 'IP';
  if (content_lower.includes('confidential') || content_lower.includes('nda')) return 'CONFIDENTIALITY';
  if (content_lower.includes('payment') || content_lower.includes('fee') || content_lower.includes('invoice')) return 'PAYMENT';
  if (content_lower.includes('renewal') || content_lower.includes('automatic')) return 'RENEWAL';
  if (content_lower.includes('jurisdiction') || content_lower.includes('govern')) return 'JURISDICTION';
  if (content_lower.includes('warrant') || content_lower.includes('represent')) return 'WARRANTIES';
  
  return 'GENERAL';
}

export async function detectRisks(chunks: any[]): Promise<IdentifiedRisk[]> {
   // Reduce text size to strictly avoid exceeding prompt lengths
   const chunksContext = selectRiskChunks(chunks, ANALYSIS_LIMITS.riskChunks).map((c, i) => `[Chunk ${i}] ${c.clause_title || ''}:\n${String(c.content || '').slice(0, 1000)}\n`).join('---\n');
   
   const prompt = `You are a strict risk management AI with expertise in contract law.

${INJECTION_RULE}
Review the following contract chunks. Identify any clauses that pose a significant legal or financial risk.

For each risk, provide:
1. severity: "low", "medium", or "high"
2. title: Short descriptive name of the risk (e.g., "Unlimited Indemnification", "Auto-renewal Without Notice")
3. description: Explanation of why this is risky (1-2 sentences)
4. recommendation: Specific action to take (be actionable and precise)
5. confidence: A number from 0-100 indicating your confidence (higher for clearer risks, lower for edge cases)
6. reasoning: Brief explanation of why you flagged this
7. risk_type: Category (INDEMNIFICATION, LIABILITY, TERMINATION, IP, CONFIDENTIALITY, PAYMENT, RENEWAL, JURISDICTION, WARRANTIES, GENERAL)

Respond as a JSON array. If no risks exist, output []. Do not output markdown code blocks.
Higher confidence (85-99) for: unlimited liability, auto-renewal without notice, missing cure periods, uncapped indemnification.
Lower confidence (60-80) for: vague language, interpretive risks, minor deviations from standard.

Focus on risks that:
- Expose one party to unlimited liability
- Allow one-sided termination without consequence
- Remove standard protections (cure periods, notice)
- Automatically renew on unfavorable terms
- Transfer IP without compensation
- Create privacy/compliance risks

CONTRACT CHUNKS:
${wrapUntrusted('CONTRACT', chunksContext)}
`;

  try {
    const { text } = await generateText({
      temperature: 0,
      abortSignal: timeoutSignal(30000).signal,
      model: models.fast,
      prompt: prompt,
      maxTokens: 900,
    });
    let risks = parseLlmJson(text) as IdentifiedRisk[];
    
    if (!Array.isArray(risks)) return [];
    
    // Post-process to ensure confidence scores and add defaults
    risks = risks.map((risk, index) => {
      // Ensure confidence is present and calculated
      if (risk.confidence === undefined || risk.confidence === null) {
        risk.confidence = calculateRiskConfidence(risk.severity, !!risk.recommendation);
      }
      
      // Ensure reasoning is present
      if (!risk.reasoning) {
        risk.reasoning = generateRiskReasoning(risk);
      }
      
      // Ensure risk_type is categorized
      if (!risk.risk_type) {
        risk.risk_type = categorizeRiskType(risk.description + ' ' + risk.title);
      }
      
      return risk;
    });
    
    return risks;
  } catch (err) {
    console.error('Error detecting risks:', err);
    throw new Error('Risk detection failed');
  }
}

// Helper to get overall analysis confidence
export function getOverallRiskConfidence(risks: IdentifiedRisk[]): number {
  if (risks.length === 0) return 100; // No risks = high confidence
  
  const avgConfidence = risks.reduce((sum, r) => sum + r.confidence, 0) / risks.length;
  const highRiskCount = risks.filter(r => r.severity === 'high').length;
  
  // Reduce confidence if there are many high-severity risks (indicates complex contract)
  const complexityPenalty = highRiskCount * 2;
  
  return Math.max(Math.round(avgConfidence - complexityPenalty), 50);
}