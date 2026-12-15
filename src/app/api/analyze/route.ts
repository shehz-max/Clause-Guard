import { NextResponse } from 'next/server';
import { runAnalysisPipeline } from '../../../lib/analysis/pipeline';
import { checkRateLimit, getClientIP } from '@/lib/rate-limit';
import { requireUser, getOwnedDocument, notFoundResponse, UUID_REGEX } from '@/lib/auth/require-user';

// Define maximum duration for Next.js to avoid Vercel 10s default timeout
export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    // Rate limiting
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
    const { documentId } = body;
    if (!documentId || !UUID_REGEX.test(documentId)) {
      return NextResponse.json({ error: 'Document ID is required' }, { status: 400 });
    }
    const owned = await getOwnedDocument(user.id, documentId);
    if (!owned) return notFoundResponse();

    const analysis = await runAnalysisPipeline(documentId);

    return NextResponse.json({ success: true, analysis });

  } catch (error: any) {
    console.error('Analysis Pipeline Error:', error);
    return NextResponse.json({ success: false, error: 'Analysis failed. Please try again.' }, { status: 500 });
  }
}
