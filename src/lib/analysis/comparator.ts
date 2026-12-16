import { generateText } from 'ai';
import { INJECTION_RULE, wrapUntrusted, timeoutSignal } from '../prompt-guard.ts';
import { parseLlmJson } from '../llm-json';
import { models } from '../groq';
import { createAdminClient } from '../supabase/server';
import { ANALYSIS_LIMITS, selectEvenly } from './coverage';

export interface BestPracticeComparison {
  topic: string;
  contract_stance: string;
  best_practice: string;
  alignment: 'aligned' | 'deviant' | 'missing';
  confidence: number; // How confident the AI is in this assessment
  source_title?: string; // Knowledge-base checklist item used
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

  const prompt = `Compare the following contract only to the supplied internal checklist items. Do not claim they are industry standards or market practice.

${INJECTION_RULE}

For each comparison, provide:
1. topic: The subject of comparison (e.g., "Indemnification Limits")
2. contract_stance: What the contract actually says
3. best_practice: The supplied checklist wording, without adding external standards
4. alignment: "aligned" (matches), "deviant" (different), or "missing" (not present)
5. source_title: Exact title of the supplied checklist item
6. deviation_severity: "minor", "moderate", or "severe" - how far from best practice

Respond as JSON array using exact lowercase keys. Do not output markdown code blocks.

BEST PRACTICES:
${wrapUntrusted('CHECKLIST', bps.map(bp => `${bp.title}: ${bp.content}`).join('\n'))}

CONTRACT EXCERPT:
${wrapUntrusted('CONTRACT', selectEvenly(chunks, ANALYSIS_LIMITS.comparisonChunks).map((c: any) => String(c.content || '').slice(0, 800)).join('\n'))}
`;

  try {
    const { text } = await generateText({
      temperature: 0,
      abortSignal: timeoutSignal(30000).signal,
      model: models.fast,
      prompt: prompt,
      maxTokens: 700,
    });
    let comparisons = parseLlmJson(text) as BestPracticeComparison[];

    if (!Array.isArray(comparisons)) return [];

    const sourceTitles = new Set(bps.map((bp:any) => String(bp.title || '').trim().toLowerCase()));
    comparisons = comparisons.filter(comp => comp && ['aligned','deviant','missing'].includes(comp.alignment) && typeof comp.source_title === 'string' && sourceTitles.has(comp.source_title.trim().toLowerCase())).map(comp => {
      delete (comp as any).industry_standard;
      comp.confidence = calculateAlignmentConfidence(comp.alignment);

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
  if (comparisons.length === 0) return 0; // No evidence is not a perfect benchmark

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