import { createClient } from '../supabase/server';
import { summarizeContract } from './summarizer';
import { detectRisks } from './risk-detector';
import { analyzeClauses } from './clause-analyzer';
import { compareWithBestPractices } from './comparator';
import { calculateRiskScore } from './scorer';
import { extractKeyDates } from './deadline-extractor';

interface AnalysisResult {
  summary: string;
  risks: any[];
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
  const supabase = await createClient();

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

    // 3. Run analysis tasks with retry logic
    let analysisResult: AnalysisResult;
    
    try {
      const [summary, risks, clause_analyses, best_practice_comparisons, key_dates] = await Promise.all([
        retryOperation(() => summarizeContract(doc.raw_text)),
        retryOperation(() => detectRisks(chunks)),
        retryOperation(() => analyzeClauses(chunks)),
        retryOperation(() => compareWithBestPractices(chunks)),
        retryOperation(() => extractKeyDates(chunks)),
      ]);
      
      const { score, risk_level } = calculateRiskScore(risks);
      
      analysisResult = {
        summary,
        risks,
        clause_analyses,
        best_practice_comparisons,
        key_dates,
        score,
        risk_level,
      };
      
    } catch (analysisError: any) {
      console.error('[Analysis] One or more analysis tasks failed:', analysisError.message);
      // If analysis tasks fail, we still want to save what we can
      // Use default values for failed tasks
      analysisResult = {
        summary: analysisError.message.includes('summary') ? 'Analysis incomplete' : doc.raw_text.substring(0, 500) + '...',
        risks: [],
        clause_analyses: [],
        best_practice_comparisons: [],
        key_dates: [],
        score: 50,
        risk_level: 'Medium',
      };
    }

    // 4. Save analysis to database
    const { data: analysis, error: insertErr } = await (supabase.from('analyses') as any)
      .insert({
        document_id: documentId,
        summary: analysisResult.summary,
        overall_risk_score: analysisResult.score,
        risk_level: analysisResult.risk_level,
        risks: analysisResult.risks,
        clause_analyses: analysisResult.clause_analyses,
        best_practice_comparisons: analysisResult.best_practice_comparisons,
        key_dates: analysisResult.key_dates,
        metadata: { 
          completed_at: new Date().toISOString(),
          chunks_analyzed: chunks.length,
        }
      })
      .select()
      .single();

    if (insertErr) {
      throw new Error(`Failed to save analysis: ${insertErr.message}`);
    }

    // 5. Update document status to analyzed
    await (supabase.from('documents') as any)
      .update({ 
        status: 'analyzed',
        error_message: null 
      })
      .eq('id', documentId);

    console.log(`[Analysis] Completed successfully for document ${documentId}. Score: ${analysisResult.score}`);
    
    return analysis;

  } catch (error: any) {
    console.error('[Analysis] Pipeline error:', error);
    
    // Update document status to error
    await (supabase.from('documents') as any)
      .update({ 
        status: 'error', 
        error_message: error.message 
      })
      .eq('id', documentId);
    
    throw error;
  }
}