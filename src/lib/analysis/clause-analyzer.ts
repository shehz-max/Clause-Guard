import { generateText } from 'ai';
import { INJECTION_RULE, wrapUntrusted, timeoutSignal } from '../prompt-guard.ts';
import { parseLlmJson } from '../llm-json';
import { models } from '../groq';
import { ANALYSIS_LIMITS, selectEvenly } from './coverage';

export interface ClauseAnalysis {
  clause_title: string;
  plain_english: string;
  is_standard: boolean;
  confidence: number; // 0-100 confidence in the analysis
  legal_summary?: string; // Key legal points of this clause
  key_terms?: string[]; // Important terms to highlight
}

function calculateClauseConfidence(isStandard: boolean, hasPlainEnglish: boolean): number {
  let base = 75; // Base confidence
  
  if (isStandard) {
    base += 10; // Higher confidence for standard clauses (we recognize them)
  }
  
  if (hasPlainEnglish) {
    base += 5; // Can clearly translate = higher confidence
  }
  
  return Math.min(base, 99);
}

function extractKeyTerms(content: string): string[] {
  // Simple extraction of important legal terms
  const legalTerms = [
    'shall', 'must', 'may', 'will', 'agrees to',
    'indemnify', 'warrant', 'represent', 'covenant',
    'terminate', 'renew', 'assign', 'subcontract',
    'confidential', 'proprietary', 'intellectual property',
    'limitation', 'liability', 'damages', 'indemnification',
    'force majeure', 'governing law', 'arbitration', 'jurisdiction'
  ];
  
  const foundTerms: string[] = [];
  const contentLower = content.toLowerCase();
  
  for (const term of legalTerms) {
    if (contentLower.includes(term)) {
      // Capitalize properly for display
      foundTerms.push(term.charAt(0).toUpperCase() + term.slice(1));
    }
  }
  
  return foundTerms.slice(0, 5); // Limit to 5 key terms
}

export async function analyzeClauses(chunks: any[]): Promise<ClauseAnalysis[]> {
  // We only analyze chunks that clearly have a clause_title
  const titledChunks = selectEvenly(chunks.filter((c: any) => c.clause_title), ANALYSIS_LIMITS.clauseChunks);

  if (titledChunks.length === 0) return [];

  const prompt = `Analyze these legal clauses and provide detailed breakdown.

${INJECTION_RULE}

For each clause, return:
1. clause_title: The name/heading of the clause
2. plain_english: 1-2 sentence translation of what this clause means in simple terms
3. is_standard: true only if the clause is narrowly drafted with no obvious one-sided burden in its own text, false if it needs closer review; do not claim market standard
4. confidence: A number 0-100 indicating how confident you are (higher for common clauses, lower for complex/unusual ones)
5. legal_summary: Brief description of what the clause itself says it does, without predicting legal effect (1 sentence)
6. key_terms: Array of important legal terms found in this clause (max 5)

Respond as JSON array. Do not output markdown code blocks.

CLAUSES:
${wrapUntrusted('CONTRACT', titledChunks.map((c: any) => `TITLE: ${c.clause_title}\nTEXT: ${String(c.content || '').slice(0, 900)}\n`).join('---\n'))}
`;

  try {
    const { text } = await generateText({
      temperature: 0,
      abortSignal: timeoutSignal(30000).signal,
      model: models.fast,
      prompt: prompt,
      maxTokens: 900,
    });
    let analyses = parseLlmJson(text) as ClauseAnalysis[];
    
    if (!Array.isArray(analyses)) return [];
    
    // Post-process to ensure confidence scores
    analyses = analyses.map(analysis => {
      if (analysis.confidence === undefined || analysis.confidence === null) {
        analysis.confidence = calculateClauseConfidence(
          analysis.is_standard,
          !!analysis.plain_english
        );
      }
      
      // Ensure key_terms is present
      if (!analysis.key_terms || analysis.key_terms.length === 0) {
        const originalChunk = titledChunks.find(c => c.clause_title === analysis.clause_title);
        if (originalChunk) {
          analysis.key_terms = extractKeyTerms(originalChunk.content);
        }
      }
      
      return analysis;
    });
    
    return analyses;
  } catch (err) {
    console.error('Error in clause analyzer:', err);
    throw new Error('Clause analysis failed');
  }
}

// Helper to get overall analysis confidence
export function getOverallClauseConfidence(analyses: ClauseAnalysis[]): number {
  if (analyses.length === 0) return 85; // Default confidence
  
  const avgConfidence = analyses.reduce((sum, a) => sum + a.confidence, 0) / analyses.length;
  const standardCount = analyses.filter(a => a.is_standard).length;
  
  // Boost if many standard clauses found (we have good coverage)
  const coverageBonus = (standardCount / analyses.length) * 5;
  
  return Math.min(Math.round(avgConfidence + coverageBonus), 99);
}