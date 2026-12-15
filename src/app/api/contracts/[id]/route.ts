import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { AppError } from '@/lib/errors';
import { requireUser, UUID_REGEX } from '@/lib/auth/require-user';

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

    // Delete related records first (cascade should handle this, but being explicit)
    // Delete analyses
    await supabase
      .from('analyses')
      .delete()
      .eq('document_id', id);

    // Delete chat messages
    await supabase
      .from('chat_messages')
      .delete()
      .eq('document_id', id);

    // Delete chunks (with embeddings)
    await supabase
      .from('chunks')
      .delete()
      .eq('document_id', id);

    // Finally delete the document
    const { error: deleteError } = await (supabase
      .from('documents') as any)
      .delete()
      .eq('id', id)
      .eq('user_id', user.id);

    if (deleteError) {
      console.error('Delete contract error:', deleteError);
      throw new AppError('Failed to delete contract', 'DELETE_FAILED', 500);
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