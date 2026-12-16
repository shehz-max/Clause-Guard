import { createAdminClient } from '../supabase/server';
import { summarizeContract } from './summarizer';
import { detectRisks } from './risk-detector';
import { analyzeClauses } from './clause-analyzer';
import { compareWithBestPractices } from './comparator';
import { computeAnalysisCoverage, stripConfidence } from './coverage';
import { generateNegotiationLanguage } from './negotiation-generator';
import { calculateRiskScore } from './scorer';
import { extractKeyDates } from './deadline-extractor';

export interface AnalysisResult {
  summary: string;
  risks: any[];
  risks_with_negotiation?: any[]; // Risks with generated negotiation language
  clause_analyses: any[];
  best_practice_comparisons: any[];
  key_dates: any[];
  score: number;
  risk_level: string;
}

import { makeBudget, runBudgetedStep } from './retry';

export { retryDelayMs } from './retry';

export async function runAnalysisPipeline(documentId: string, deadlineMs: number = Date.now() + 52000): Promise<any> {
  // Internal pipeline: entry points (upload/analyze) already enforced
  // authentication + ownership. Admin client so status updates are not
  // silently blocked by RLS in a background task.
  const supabase = createAdminClient();

  try {
    // 1. Fetch document
    const { data: documentData, error: docErr } = await (supabase.from('documents') as any)
      .select('*')
      .eq('id', documentId)
      .single();
    
    const doc = (documentData as any);
    if (docErr || !doc) {
      throw new Error(`Document not found: ${docErr?.message || 'Unknown error'}`);
    }

    // Update status to processing
    await (supabase.from('documents') as any).update({ 
      status: 'processing',
      error_message: null 
    }).eq('id', documentId);

    // 2. Fetch chunks
    const { data: chunksData, error: chunkErr } = await (supabase.from('chunks') as any)
      .select('*')
      .eq('document_id', documentId)
      .order('chunk_index');
    
    const chunks = (chunksData as any[]) || [];
    if (chunkErr || chunks.length === 0) {
      throw new Error(`Document chunks not found: ${chunkErr?.message || 'No chunks'}`);
    }

    console.log(`[Analysis] Found ${chunks.length} chunks for document ${documentId}`);

    // 3. Run analysis tasks SEQUENTIALLY. Parallel steps burst past
    // the provider per-minute token limit on long contracts (the
    // 14-page hard test failed every step with 429s). One step
    // failing must not kill the whole analysis either: record it in
    // metadata.failed_steps and keep the steps that succeeded.
    let analysisResult: Partial<AnalysisResult> = {};
    const failedSteps: string[] = [];
    const budget = makeBudget(deadlineMs);
    const step = <T,>(name: string, run: () => Promise<T>, fallback: T): Promise<T> =>
      runBudgetedStep(name, run, fallback, budget, failedSteps);

    const titles = chunks.map((c: any) => c.clause_title).filter(Boolean);
    const summaryResult = await step('summary', () => summarizeContract(doc.raw_text), {
      summary: `Automated summary could not be generated for this contract. It has ${chunks.length} indexed sections${titles.length ? ` including ${titles.slice(0, 4).join(', ')}` : ''}. Use Ask to check a specific clause.`,
      confidence: 0, key_points: [], risk_summary: '', recommendation: '',
    });
    const risks = await step('risks', () => detectRisks(chunks), [] as any[]);
    const clause_analyses = await step('clauses', () => analyzeClauses(chunks), [] as any[]);
    const best_practice_comparisons = await step('comparisons', () => compareWithBestPractices(chunks), [] as any[]);
    const key_dates = await step('key_dates', () => extractKeyDates(chunks), [] as any[]);

    // Even if every LLM step failed (provider quota), save the
    // partial result with failed_steps recorded: the contract is
    // indexed and Ask works, so an error status would be a lie.
    if (failedSteps.length >= 5) {
      console.error('[Analysis] All steps failed; saving partial analysis with failed_steps');
    }

    let risksWithNegotiation = risks;
    if (risks.length > 0 && Date.now() < budget.startDeadline - 6000) {
      try {
        risksWithNegotiation = await generateNegotiationLanguage(risks, chunks);
      } catch (negErr) {
        console.error('[Analysis] Failed to generate negotiation language:', negErr);
        risksWithNegotiation = risks;
      }
    }

    const { score, risk_level } = calculateRiskScore(risks);
    analysisResult = {
      summary: summaryResult.summary,
      risks: stripConfidence(risks),
      risks_with_negotiation: stripConfidence(risksWithNegotiation),
      clause_analyses: stripConfidence(clause_analyses),
      best_practice_comparisons: stripConfidence(best_practice_comparisons),
      key_dates,
      score,
      risk_level,
    };

    // 4. Record exactly how much of the contract each step reviewed.
    // Analysis reads a bounded head of long contracts; metadata and
    // the UI must say so instead of claiming all chunks were analyzed.
    const coverage = computeAnalysisCoverage({
      totalChunks: chunks.length,
      titledChunks: chunks.filter((c: any) => c.clause_title).length,
      rawTextLength: (doc.raw_text || '').length,
      joinedChunkChars: chunks.map((c: any) => c.content || '').join('\n').length,
    });

    // 5. Save analysis to database. Replace any prior analysis so
    // re-analysis never leaves duplicate/stale rows for the UI to pick.
    await (supabase.from('analyses') as any).delete().eq('document_id', documentId);
    const { data: analysis, error: insertErr } = await (supabase.from('analyses') as any)
      .insert({
        document_id: documentId,
        summary: analysisResult.summary,
        overall_risk_score: analysisResult.score,
        risk_level: analysisResult.risk_level,
        risks: analysisResult.risks_with_negotiation ?? analysisResult.risks,
        clause_analyses: analysisResult.clause_analyses,
        best_practice_comparisons: analysisResult.best_practice_comparisons,
        key_dates: analysisResult.key_dates,
        metadata: {
          completed_at: new Date().toISOString(),
          chunks_total: coverage.total_chunks,
          coverage,
          coverage_complete: coverage.coverage_complete,
          coverage_note: coverage.coverage_note,
          has_negotiation_language: (analysisResult.risks_with_negotiation?.length || 0) > 0,
          failed_steps: failedSteps,
        }
      })
      .select()
      .single();

    if (insertErr) {
      throw new Error(`Failed to save analysis: ${insertErr.message}`);
    }

    // 6. Update document status to analyzed (checked: an unchecked
    // failure here leaves the UI spinning on a finished analysis).
    const { error: statusErr } = await (supabase.from('documents') as any)
      .update({
        status: 'analyzed',
        error_message: null
      })
      .eq('id', documentId);
    if (statusErr) {
      throw new Error(`Failed to mark document analyzed: ${statusErr.message}`);
    }

    console.log(`[Analysis] Completed for document ${documentId}. Score: ${analysisResult.score}, Coverage complete: ${coverage.coverage_complete}`);
    
    return analysis;

  } catch (error: any) {
    console.error('[Analysis] Pipeline error:', error);
    
    await (supabase.from('documents') as any)
      .update({ 
        status: 'error', 
        error_message: error.message 
      })
      .eq('id', documentId);
    
    throw error;
  }
}