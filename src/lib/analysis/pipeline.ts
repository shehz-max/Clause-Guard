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

async function retryOperation<T>(
  operation: () => Promise<T>,
  maxRetries: number = 2,
  delay: number = 1000
): Promise<T> {
  let lastError: Error | null = null;
  
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error: any) {
      lastError = error;
      if (attempt < maxRetries) {
        console.log(`Analysis step failed, retrying (${attempt + 1}/${maxRetries})...`);
        await new Promise(resolve => setTimeout(resolve, delay * (attempt + 1)));
      }
    }
  }
  
  throw lastError;
}

export async function runAnalysisPipeline(documentId: string): Promise<any> {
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

    // 3. Run analysis tasks
    let analysisResult: Partial<AnalysisResult> = {};
    
    try {
      // Run summary first
      const summaryResult = await retryOperation(() => summarizeContract(doc.raw_text));
      
      // Run core analyses in parallel
      const [risks, clause_analyses, best_practice_comparisons, key_dates] = await Promise.all([
        retryOperation(() => detectRisks(chunks)),
        retryOperation(() => analyzeClauses(chunks)),
        retryOperation(() => compareWithBestPractices(chunks)),
        retryOperation(() => extractKeyDates(chunks)),
      ]);
      
      // Generate negotiation language for risks
      let risksWithNegotiation = risks;
      if (risks.length > 0) {
        console.log(`[Analysis] Generating negotiation language for ${risks.length} risks...`);
        try {
          risksWithNegotiation = await generateNegotiationLanguage(risks, chunks);
          console.log(`[Analysis] Negotiation language generated successfully`);
        } catch (negErr) {
          console.error('[Analysis] Failed to generate negotiation language:', negErr);
          risksWithNegotiation = risks; // Fall back to risks without negotiation
        }
      }
      
      const { score, risk_level } = calculateRiskScore(risks);
      
      // Confidence percentages are model self-report / lookup tables,
      // not measurements: strip them before storage or display.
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
      
    } catch (analysisError: any) {
      // Honest failure: no invented score, no "analyzed" status.
      // The outer catch marks the document error with the reason.
      console.error('[Analysis] One or more analysis tasks failed:', analysisError.message);
      throw new Error('Analysis failed. Please retry analysis for this contract.');
    }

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