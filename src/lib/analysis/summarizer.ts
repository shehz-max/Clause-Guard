import { generateText } from 'ai';
import { models } from '../groq';

export interface ContractSummary {
  summary: string;
  confidence: number;
  key_points: string[];
  risk_summary: string;
  recommendation: string;
}

export async function summarizeContract(fullText: string): Promise<ContractSummary> {
  // If contract is too huge, truncate to roughly 20k chars as standard context length
  const textContext = fullText.slice(0, 20000);

  const prompt = `You are an expert contract lawyer. 
Analyze this contract and provide a comprehensive summary with high confidence scoring.

For your response, provide:
1. summary: 3-5 sentence plain-English executive summary of the contract
2. confidence: A number 0-100 indicating how confident you are in this summary (higher for clearer contracts, lower for complex/vague ones)
3. key_points: Array of 3-5 most important things to know about this contract
4. risk_summary: One-sentence overview of the overall risk level
5. recommendation: One-sentence overall recommendation

Output as JSON with exact keys. Do not output markdown code blocks.

Higher confidence (85-99) for: clearly structured contracts, standard clauses, well-defined terms.
Lower confidence (60-80) for: vague language, missing sections, non-standard structures.

CONTRACT:
${textContext}
`;

  try {
    const { text } = await generateText({
      model: models.fast,
      prompt: prompt,
    });
    const cleanText = text.replace(/```json/g, '').replace(/```/g, '').trim();
    const result = JSON.parse(cleanText) as ContractSummary;
    
    // Ensure confidence is present
    if (result.confidence === undefined || result.confidence === null) {
      // Calculate based on content quality
      let confidence = 75;
      
      // Boost for having key_points
      if (result.key_points && result.key_points.length > 0) {
        confidence += 10;
      }
      
      // Boost for having recommendation
      if (result.recommendation && result.recommendation.length > 10) {
        confidence += 5;
      }
      
      result.confidence = Math.min(confidence, 99);
    }
    
    // Ensure key_points exists
    if (!result.key_points || result.key_points.length === 0) {
      result.key_points = [
        "Review individual risks for detailed analysis",
        "Check all deadlines and renewal terms",
        "Consult legal counsel for complex clauses"
      ];
    }
    
    return result;
  } catch (err) {
    console.error('Error generating summary:', err);
    return {
      summary: 'Summary generation failed due to an API error.',
      confidence: 0,
      key_points: [],
      risk_summary: 'Unable to assess - summary failed',
      recommendation: 'Please re-upload the contract or contact support'
    };
  }
}

// Helper to get overall summary confidence
export function getOverallSummaryConfidence(summaries: ContractSummary[]): number {
  if (summaries.length === 0) return 85;
  
  const avgConfidence = summaries.reduce((sum, s) => sum + s.confidence, 0) / summaries.length;
  return Math.round(avgConfidence);
}