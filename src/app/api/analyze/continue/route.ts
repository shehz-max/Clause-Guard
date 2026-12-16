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
  const { documentId, delayMs } = body || {};
  if (!documentId || !UUID_REGEX.test(documentId)) {
    return NextResponse.json({ error: 'Document ID is required' }, { status: 400 });
  }
  if (!verifyContinuationToken(documentId, req.headers.get('x-analysis-token'))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const origin = new URL(req.url).origin;
  const delay = Math.min(Math.max(Number(delayMs) || 0, 0), 20000);
  const requestStart = Date.now();
  waitUntil(
    (async () => {
      if (delay > 0) await new Promise((r) => setTimeout(r, delay));
      // Absolute deadline: delay slept inside waitUntil counts
      // toward maxDuration=60; pipeline must not grant itself a
      // fresh 50s after it (kill mid-wave, progress lost).
      return runAnalysisPipeline(documentId, { origin, deadlineMs: requestStart + 55000 });
    })().catch((err) => {
      console.error(`[Analysis] Continuation slice failed for ${documentId}:`, err);
    }),
  );
  return NextResponse.json({ success: true, status: 'processing' }, { status: 202 });
}
