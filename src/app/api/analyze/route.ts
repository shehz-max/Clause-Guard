import { NextResponse } from 'next/server';
import { waitUntil } from '@vercel/functions';
import { runAnalysisPipeline } from '../../../lib/analysis/pipeline';
import { checkRateLimit, getClientIP } from '@/lib/rate-limit';
import { requireUser, getOwnedDocument, notFoundResponse, UUID_REGEX } from '@/lib/auth/require-user';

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

    const origin = new URL(req.url).origin;
    waitUntil(
      runAnalysisPipeline(documentId, mode === 'full' ? { origin, reset: true } : { origin, retryFailedOnly: true }).catch((err) => {
        console.error(`[Analysis] Background analysis failed for ${documentId}:`, err);
      }),
    );

    return NextResponse.json({ success: true, status: 'processing' }, { status: 202 });

  } catch (error: any) {
    console.error('Analysis Pipeline Error:', error);
    return NextResponse.json({ success: false, error: 'Analysis failed. Please try again.' }, { status: 500 });
  }
}
