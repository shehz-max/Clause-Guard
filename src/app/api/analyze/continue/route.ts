import { NextResponse } from 'next/server';
import { waitUntil } from '@vercel/functions';
import { runAnalysisPipeline, verifyContinuationToken } from '@/lib/analysis/pipeline';
import { UUID_REGEX } from '@/lib/auth/require-user';

export const maxDuration = 60;

/**
 * Internal background continuation for full-coverage analysis.
 * Each slice chains the next one here; the response returns
 * immediately and the slice runs in waitUntil. Authenticated by an
 * HMAC token derived server-side — never callable from a browser
 * session alone.
 */
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const { documentId } = body || {};
  if (!documentId || !UUID_REGEX.test(documentId)) {
    return NextResponse.json({ error: 'Document ID is required' }, { status: 400 });
  }
  if (!verifyContinuationToken(documentId, req.headers.get('x-analysis-token'))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const origin = new URL(req.url).origin;
  waitUntil(
    runAnalysisPipeline(documentId, { origin }).catch((err) => {
      console.error(`[Analysis] Continuation slice failed for ${documentId}:`, err);
    }),
  );
  return NextResponse.json({ success: true, status: 'processing' }, { status: 202 });
}
