import { NextResponse } from 'next/server';
import { waitUntil } from '@vercel/functions';
import { runAnalysisPipeline } from '../../../lib/analysis/pipeline';
import { checkRateLimit, getClientIP } from '@/lib/rate-limit';
import { requireUser, getOwnedDocument, notFoundResponse, UUID_REGEX } from '@/lib/auth/require-user';
import { assessIndexing, INDEXING_MESSAGE, INCOMPLETE_MESSAGE } from '@/lib/indexing-gate';
import { createAdminClient } from '@/lib/supabase/server';
import { checkUserRateLimit, USER_RATE_LIMITS } from '@/lib/rate-limit-db';

export const maxDuration = 60;

/**
 * Start (or restart) full-coverage background analysis. Returns as
 * soon as the first slice is queued; progress is persisted per
 * section group and the contract page polls /api/contract/status.
 * A long contract finishes across chained background slices instead
 * of being squeezed into this one request window.
 */
export async function POST(req: Request) {
  try {
    const ip = getClientIP(req)
    const { allowed, resetIn } = checkRateLimit(`${ip}:analyze`, { windowMs: 60000, maxRequests: 5 })
    if (!allowed) {
      return NextResponse.json(
        { error: 'Rate limit exceeded. Try again later.', retryAfter: Math.ceil(resetIn / 1000) },
        { status: 429 }
      )
    }

    const { user, errorResponse } = await requireUser();
    if (errorResponse) return errorResponse;
    const body = await req.json();
    const { documentId, mode } = body;
    if (!documentId || !UUID_REGEX.test(documentId)) {
      return NextResponse.json({ error: 'Document ID is required' }, { status: 400 });
    }
    const owned = await getOwnedDocument(user.id, documentId);
    if (!owned) return notFoundResponse();

    const indexing = assessIndexing(owned);
    if (indexing.state === 'indexing') {
      return NextResponse.json({ success: false, error: INDEXING_MESSAGE }, { status: 409 });
    }
    if (indexing.state === 'stale-indexing' || indexing.state === 'incomplete') {
      return NextResponse.json({ success: false, error: INCOMPLETE_MESSAGE }, { status: 409 });
    }

    const quota = USER_RATE_LIMITS.analyzePerMinute;
    const result = await checkUserRateLimit(
      createAdminClient(), user.id, quota.bucket, quota.limit, quota.windowSeconds,
    );
    if (!result.allowed) {
      return NextResponse.json(
        { error: 'Rate limit exceeded. Try again later.', retryAfter: result.retryAfterSeconds },
        { status: 429 }
      );
    }

    const origin = new URL(req.url).origin;
    waitUntil(
      runAnalysisPipeline(documentId, mode === 'full' ? { origin, reset: true, deadlineMs: Date.now() + 55000 } : { origin, retryFailedOnly: true, deadlineMs: Date.now() + 55000 }).catch((err) => {
        console.error(`[Analysis] Background analysis failed for ${documentId}:`, err);
      }),
    );

    return NextResponse.json({ success: true, status: 'processing' }, { status: 202 });

  } catch (error: any) {
    console.error('Analysis Pipeline Error:', error);
    return NextResponse.json({ success: false, error: 'Analysis failed. Please try again.' }, { status: 500 });
  }
}
