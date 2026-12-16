import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { AppError } from '@/lib/errors';
import { requireUser, UUID_REGEX } from '@/lib/auth/require-user';
import { analysisEvidenceSnapshot } from '@/lib/contract-status';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { user, errorResponse } = await requireUser();
    if (errorResponse) return errorResponse;
    const { id } = await params;
    if (!id || !UUID_REGEX.test(id)) {
      throw new AppError('Invalid contract ID format', 'INVALID_ID', 400);
    }
    const supabase = createAdminClient();
    // Ownership-scoped lookup: another account's contract is a 404.
    const { data: document, error: fetchError } = await (supabase
      .from('documents') as any)
      .select('id, filename')
      .eq('id', id)
      .eq('user_id', user.id)
      .maybeSingle();

    if (fetchError || !document) {
      throw new AppError('Contract not found', 'NOT_FOUND', 404);
    }

    // Evidence preservation: the cascade below deletes the
    // analyses row holding failed_group_reasons/attempts, which
    // made every deleted partial contract undiagnosable. Snapshot
    // it to the server log first (no document text included).
    const { data: analysisRow } = await (supabase
      .from('analyses') as any)
      .select('metadata')
      .eq('document_id', id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (analysisRow?.metadata) {
      console.error('[AnalysisEvidence]', JSON.stringify(
        analysisEvidenceSnapshot(analysisRow.metadata, id, 'contract-delete')));
    }

    // Atomic delete: one statement on documents, children removed
    // by ON DELETE CASCADE (chunks/analyses/chat_messages). The old
    // order deleted children first, so a failed document delete
    // left a hollow contract behind. Ownership is in the WHERE
    // clause and the returned row proves something was deleted.
    const { data: deleted, error: deleteError } = await (supabase
      .from('documents') as any)
      .delete()
      .eq('id', id)
      .eq('user_id', user.id)
      .select('id');

    if (deleteError && String(deleteError.code) === '23503') {
      // Cascade missing in this database: best-effort explicit
      // order, checking every step (the old code ignored child
      // delete errors entirely). Still ownership-scoped via the
      // lookup above.
      for (const table of ['analyses', 'chat_messages', 'chunks'] as const) {
        const { error } = await supabase.from(table).delete().eq('document_id', id);
        if (error) {
          console.error(`Delete contract: ${table} delete failed:`, error);
          throw new AppError('Failed to delete contract', 'DELETE_FAILED', 500);
        }
      }
      const retry = await (supabase.from('documents') as any)
        .delete()
        .eq('id', id)
        .eq('user_id', user.id)
        .select('id');
      if (retry.error || !retry.data || retry.data.length === 0) {
        console.error('Delete contract error:', retry.error);
        throw new AppError('Failed to delete contract', 'DELETE_FAILED', 500);
      }
    } else if (deleteError) {
      console.error('Delete contract error:', deleteError);
      throw new AppError('Failed to delete contract', 'DELETE_FAILED', 500);
    } else if (!deleted || deleted.length === 0) {
      throw new AppError('Contract not found', 'NOT_FOUND', 404);
    }

    console.log(`Contract deleted: ${id} (${document.filename})`);

    return NextResponse.json({
      success: true,
      message: 'Contract deleted successfully',
      deletedId: id
    });

  } catch (error: any) {
    console.error('Delete contract error:', error);
    
    if (error instanceof AppError) {
      return NextResponse.json(
        { success: false, error: error.message, code: error.code },
        { status: error.statusCode }
      );
    }

    return NextResponse.json(
      { success: false, error: 'Failed to delete contract', code: 'UNKNOWN' },
      { status: 500 }
    );
  }
}

// GET single contract (for future use)
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { user, errorResponse } = await requireUser();
    if (errorResponse) return errorResponse;
    const { id } = await params;
    if (!id || !UUID_REGEX.test(id)) {
      throw new AppError('Invalid contract ID format', 'INVALID_ID', 400);
    }
    const supabase = createAdminClient();

    const { data: document, error } = await (supabase
      .from('documents') as any)
      .select(`
        id,
        filename,
        file_type,
        file_size_bytes,
        page_count,
        status,
        created_at,
        analyses (
          id,
          overall_risk_score,
          risk_level,
          summary
        )
      `)
      .eq('id', id)
      .eq('user_id', user.id)
      .maybeSingle();

    if (error || !document) {
      throw new AppError('Contract not found', 'NOT_FOUND', 404);
    }

    return NextResponse.json({
      success: true,
      data: document
    });

  } catch (error: any) {
    console.error('Get contract error:', error);
    
    if (error instanceof AppError) {
      return NextResponse.json(
        { success: false, error: error.message, code: error.code },
        { status: error.statusCode }
      );
    }

    return NextResponse.json(
      { success: false, error: 'Failed to fetch contract', code: 'UNKNOWN' },
      { status: 500 }
    );
  }
}