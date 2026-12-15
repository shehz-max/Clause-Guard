import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { requireUser, UUID_REGEX } from '@/lib/auth/require-user';
import { AppError } from '@/lib/errors';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function GET(request: Request) {
  try {
    const { user, errorResponse } = await requireUser();
    if (errorResponse) return errorResponse;
    // This route has no [id] segment; the id arrives as ?id= (the old
    // params destructure always 400'd).
    const id = new URL(request.url).searchParams.get('id');
    if (!id || !UUID_REGEX.test(id)) {
      throw new AppError('Invalid contract ID format', 'INVALID_ID', 400);
    }
    const supabase = createAdminClient();

    // Get document with analysis
    const { data: document, error: docError } = await (supabase
      .from('documents') as any)
      .select(`
        id,
        filename,
        status,
        created_at,
        page_count,
        error_message,
        analyses (
          id,
          overall_risk_score,
          risk_level,
          created_at
        )
      `)
      .eq('id', id)
      .eq('user_id', user.id)
      .maybeSingle();

    if (docError) {
      if (docError.code === 'PGRST116') {
        throw new AppError('Contract not found', 'NOT_FOUND', 404);
      }
      throw new AppError('Database error', 'DATABASE_ERROR', 500);
    }

    if (!document) {
      throw new AppError('Contract not found', 'NOT_FOUND', 404);
    }

    // Determine progress based on status
    const progressMap: Record<string, number> = {
      'processing': 50,
      'analyzed': 100,
      'error': -1, // Indicates failure
      'failed': -1
    };

    const response = {
      id: document.id,
      filename: document.filename,
      status: document.status,
      progress: progressMap[document.status] ?? 0,
      pageCount: document.page_count,
      createdAt: document.created_at,
      error: ['error','failed'].includes(document.status) ? document.error_message : null,
      analysis: Array.isArray(document.analyses) && document.analyses.length > 0 ? {
        id: document.analyses[0].id,
        riskScore: document.analyses[0].overall_risk_score,
        riskLevel: document.analyses[0].risk_level,
        createdAt: document.analyses[0].created_at
      } : null
    };

    return NextResponse.json({
      success: true,
      data: response
    });

  } catch (error: any) {
    console.error('Contract status error:', error);
    
    if (error instanceof AppError) {
      return NextResponse.json(
        { success: false, error: error.message, code: error.code },
        { status: error.statusCode }
      );
    }

    return NextResponse.json(
      { success: false, error: 'Failed to fetch contract status', code: 'UNKNOWN' },
      { status: 500 }
    );
  }
}