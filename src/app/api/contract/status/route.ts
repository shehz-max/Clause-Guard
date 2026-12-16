import { NextResponse } from 'next/server';
import { waitUntil } from '@vercel/functions';
import { createAdminClient } from '@/lib/supabase/server';
import { requireUser, UUID_REGEX } from '@/lib/auth/require-user';
import { AppError } from '@/lib/errors';
import { runAnalysisPipeline } from '@/lib/analysis/pipeline';
import { assessIndexing, INCOMPLETE_MESSAGE } from '@/lib/indexing-gate';
import { isMissingSchemaError } from '@/lib/auth/require-user';
import { deriveContractStatus } from '@/lib/contract-status';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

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

    const selectDocument = (columns: string) => (supabase
      .from('documents') as any)
      .select(columns)
      .eq('id', id)
      .eq('user_id', user.id)
      .maybeSingle();
    const legacyColumns = `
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
          created_at,
          metadata
        )
      `;
    let { data: document, error: docError } = await selectDocument(
      legacyColumns.replace('error_message,',
        'error_message, chunk_count, indexed_at, ingestion_warnings,'),
    );
    if (docError && isMissingSchemaError(docError)) {
      // Pre-migration-013 column set.
      ({ data: document, error: docError } = await selectDocument(legacyColumns));
    }

    if (docError) {
      if (docError.code === 'PGRST116') {
        throw new AppError('Contract not found', 'NOT_FOUND', 404);
      }
      throw new AppError('Database error', 'DATABASE_ERROR', 500);
    }

    if (!document) {
      throw new AppError('Contract not found', 'NOT_FOUND', 404);
    }

    const analysisRow = Array.isArray(document.analyses) && document.analyses.length > 0
      ? document.analyses[0]
      : null;
    const state = analysisRow?.metadata?.state;
    const progressInfo = analysisRow?.metadata?.progress || null;

    // Stale indexing: the upload function was killed mid-index.
    // Surface an honest error instead of "processing" forever, and
    // never let analysis treat the fragment as whole.
    const indexing = assessIndexing(document);
    if (indexing.state === 'stale-indexing') {
      await (supabase.from('documents') as any)
        .update({ status: 'error', error_message: INCOMPLETE_MESSAGE })
        .eq('id', id)
        .eq('user_id', user.id);
      document.status = 'error';
      document.error_message = INCOMPLETE_MESSAGE;
    }

    // Completed analysis, lost status write: reconcile immediately
    // instead of reporting processing (and re-kicking a pipeline
    // that has nothing left to do).
    if (document.status === 'processing' && state?.phase === 'complete') {
      await (supabase.from('documents') as any)
        .update({ status: 'analyzed', error_message: null })
        .eq('id', id)
        .eq('user_id', user.id);
      document.status = 'analyzed';
      document.error_message = null;
    }

    // Self-healing: a processing document whose background slice
    // chain went quiet (function killed, chain fetch lost, tab
    // closed mid-backoff) gets re-kicked by the poll itself. The
    // pipeline lock makes concurrent kicks harmless.
    // Never re-kick a terminal analysis: phase complete + a lost
    // status write is Partial/Ready (derived below), not work.
    if (document.status === 'processing' && state?.phase !== 'complete') {
      const lastUpdate = state?.updated_at
        ? new Date(state.updated_at).getTime()
        : new Date(document.created_at).getTime();
      const lockActive = typeof state?.lock_until === 'number' && state.lock_until > Date.now();
      const backoffActive = typeof state?.next_attempt_at === 'number' && state.next_attempt_at > Date.now() + 5000;
      if (!lockActive && !backoffActive && Date.now() - lastUpdate > 20000) {
        const origin = new URL(request.url).origin;
        waitUntil(
          runAnalysisPipeline(id, { origin, deadlineMs: Date.now() + 55000 }).catch((err) => {
            console.error(`[Analysis] Status re-kick failed for ${id}:`, err);
          }),
        );
      }
    }

    // Single derived status, same helper as dashboard and contract
    // page: terminal-degraded is 'partial', never 'processing', even
    // if the documents.status write above was lost. Raw `status`
    // stays for existing pollers; derived_status is the truth.
    const derived = deriveContractStatus({
      documentStatus: document.status,
      errorMessage: document.error_message,
      metadata: analysisRow?.metadata,
    });

    const response = {
      id: document.id,
      filename: document.filename,
      status: document.status,
      derived_status: derived.status,
      derived_label: derived.label,
      phase: derived.phase,
      failed_groups: derived.failedGroups,
      degraded: derived.degraded,
      last_error: derived.lastError,
      // Failure evidence, owner-scoped like the rest of this
      // response. Reasons/attempts were stored in metadata but
      // never exposed, so a partial contract could not be
      // diagnosed from the API before deletion destroyed them.
      failed_group_reasons:
        analysisRow?.metadata?.failed_group_reasons ||
        state?.failed_group_reasons || {},
      group_attempts: state?.attempts || {},
      group_tries: state?.tries || {},
      group_timeout_attempts: state?.timeout_attempts || {},
      slices: state?.slices ?? null,
      rate_limit_slices: state?.rate_limit_slices ?? null,
      next_attempt_at: state?.next_attempt_at || null,
      coverage: {
        total_sections: derived.coverage.totalSections,
        detailed_sections: derived.coverage.detailedSections,
        fallback_sections: derived.coverage.fallbackSections,
        preview_sections: derived.coverage.previewSections,
        groups_total: derived.coverage.groupsTotal,
        groups_failed: derived.coverage.groupsFailed,
        note: derived.coverage.note,
        progress_note: derived.coverage.progressNote,
      },
      progress: derived.status === 'processing'
        ? (progressInfo?.percent ?? 5)
        : derived.status === 'needs_attention' ? -1 : 100,
      progressInfo,
      pageCount: document.page_count,
      createdAt: document.created_at,
      ingestionWarnings: Array.isArray(document.ingestion_warnings)
        ? document.ingestion_warnings
        : [],
      indexing: indexing.state,
      error: derived.status === 'needs_attention'
        ? (document.error_message || derived.lastError)
        : null,
      analysis: analysisRow &&
        (derived.status === 'ready' || derived.status === 'partial') ? {
        id: analysisRow.id,
        riskScore: analysisRow.overall_risk_score,
        riskLevel: analysisRow.risk_level,
        createdAt: analysisRow.created_at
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
