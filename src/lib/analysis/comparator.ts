import { generateText } from 'ai';
import { models } from '../groq';
import { createAdminClient } from '../supabase/server';
import { ANALYSIS_LIMITS } from './coverage';

export interface BestPracticeComparison {
  topic: string;
  contract_stance: string;
  best_practice: string;
  alignment: 'aligned' | 'deviant' | 'missing';
  confidence: number; // How confident the AI is in this assessment
  industry_standard?: string; // What the industry standard is
  deviation_severity?: 'minor' | 'moderate' | 'severe'; // How far from best practice
}

function calculateAlignmentConfidence(alignment: string): number {
  const confidenceByType = {
    aligned: 90,    // High confidence when it matches
    deviant: 75,   // Moderate when it deviates
    missing: 60   // Lower when clause is missing
  };
  
  return confidenceByType[alignment as keyof typeof confidenceByType] || 70;
}

export async function compareWithBestPractices(chunks: any[]): Promise<BestPracticeComparison[]> {
  const supabase = createAdminClient();
  const { data: bpsData } = await (supabase.from('knowledge_base') as any)
    .select('title, content, metadata')
    .eq('category', 'best_practice')
    .limit(5);
  const bps = (bpsData as any[]) || [];
  
  if (bps.length === 0) return [];

  const prompt = `Compare the following contract to these 5 best practices. 

For each comparison, provide:
1. topic: The subject of comparison (e.g., "Indemnification Limits")
2. contract_stance: What the contract actually says
3. best_practice: What the industry standard recommends
4. alignment: "aligned" (matches), "deviant" (different), or "missing" (not present)
5. confidence: 0-100 indicating how confident you are in this assessment
6. industry_standard: Brief description of the industry norm
7. deviation_severity: "minor", "moderate", or "severe" - how far from best practice

Respond as JSON array using exact lowercase keys. Do not output markdown code blocks.

BEST PRACTICES:
${bps.map(bp => `${bp.title}: ${bp.content}`).join('\n')}

CONTRACT EXCERPT:
${chunks.slice(0, ANALYSIS_LIMITS.comparisonChunks).map((c: any) => c.content).join('\n')}
`;

  try {
    const { text } = await generateText({
      model: models.fast,
      prompt: prompt,
    });
    const cleanText = text.replace(/```json/g, '').replace(/```/g, '').trim();
    let comparisons = JSON.parse(cleanText) as BestPracticeComparison[];
    
    if (!Array.isArray(comparisons)) return [];
    
    // Post-process to ensure confidence scores
    comparisons = comparisons.map(comp => {
      if (comp.confidence === undefined || comp.confidence === null) {
        comp.confidence = calculateAlignmentConfidence(comp.alignment);
      }
      
      // Set default deviation severity if not present
      if (!comp.deviation_severity) {
        if (comp.alignment === 'aligned') comp.deviation_severity = 'minor';
        else if (comp.alignment === 'missing') comp.deviation_severity = 'severe';
        else comp.deviation_severity = 'moderate';
      }
      
      return comp;
    });
    
    return comparisons;
  } catch (err) {
    console.error('Error in comparator:', err);
    throw new Error('Best-practice comparison failed');
  }
}

// Helper to calculate overall benchmark score (0-100)
export function calculateBenchmarkScore(comparisons: BestPracticeComparison[]): number {
  if (comparisons.length === 0) return 100; // No comparisons = perfect score
  
  let totalScore = 0;
  
  for (const comp of comparisons) {
    let compScore = comp.confidence; // Start with confidence
    
    // Adjust based on alignment
    if (comp.alignment === 'aligned') {
      compScore = 100; // Perfect match
    } else if (comp.alignment === 'missing') {
      compScore = compScore * 0.5; // Missing clause is risky
    } else {
      // Deviant - reduce based on severity
      const severityMultiplier = {
        minor: 0.8,
        moderate: 0.6,
        severe: 0.4
      };
      compScore = compScore * (severityMultiplier[comp.deviation_severity as keyof typeof severityMultiplier] || 0.6);
    }
    
    totalScore += compScore;
  }
  
  return Math.round(totalScore / comparisons.length);
}