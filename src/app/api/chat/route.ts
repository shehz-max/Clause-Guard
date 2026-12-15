import { streamText } from 'ai';
import { createGroq } from '@ai-sdk/groq';
import { processRagQuery } from '../../../lib/rag/retriever';
import { NextResponse } from 'next/server';
import { checkRateLimit, getClientIP } from '@/lib/rate-limit';
import { createAdminClient } from '@/lib/supabase/server';
import { requireUser, getOwnedDocument, notFoundResponse, UUID_REGEX } from '@/lib/auth/require-user';

// Allow streaming responses up to 60 seconds (quality model needs more time)
export const maxDuration = 60;

// Create a fresh Groq instance for this request
function getGroqClient() {
  return createGroq({
    apiKey: process.env.GROQ_API_KEY,
  });
}

export async function POST(req: Request) {
  const startTime = Date.now();
  
  try {
    // Rate limiting
    const ip = getClientIP(req)
    const { allowed, resetIn } = checkRateLimit(`${ip}:chat`, { windowMs: 60000, maxRequests: 30 })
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
    // Client history is untrusted: only user/assistant turns, capped
    // length, string content. Fabricated system turns never reach the LLM.
    const rawMessages = Array.isArray(body.messages) ? body.messages : [];
    const messages = rawMessages
      .filter((m: any) => (m?.role === 'user' || m?.role === 'assistant') && typeof m?.content === 'string' && m.content.length <= 8000)
      .slice(-12);

    if (messages.length === 0 || messages[messages.length - 1].role !== 'user') {
      return NextResponse.json({ error: 'Messages are required' }, { status: 400 });
    }
    
    if (!documentId) {
      return NextResponse.json({ error: 'Document ID is required' }, { status: 400 });
    }

    if (!UUID_REGEX.test(documentId)) {
      return NextResponse.json({ error: 'Invalid document ID format' }, { status: 400 });
    }

    // Ownership gate before any read/write on this document.
    const owned = await getOwnedDocument(user.id, documentId);
    if (!owned) return notFoundResponse();

    const supabase = createAdminClient();

    // Save user message (non-blocking)
    const userMessage = messages[messages.length - 1];
    if (userMessage.role === 'user') {
      supabase.from('chat_messages').insert({
        document_id: documentId,
        role: 'user',
        content: userMessage.content,
      }).then(({ error }) => {
        if (error) console.error('Failed to save user message:', error);
      });
    }

    const latestMessage = messages[messages.length - 1];
    const userQuery = latestMessage.content;

    // Never log contract questions: they can contain client detail.

    // Run RAG pipeline with timeout
    console.log(`[AI Copilot] Step 1: Running RAG context retrieval...`);
    let promptContext = '';
    let citationMap: Record<string, any> = {};
    let refusal: string | null = null;
    
    try {
      const ragResult = await Promise.race([
        processRagQuery(userQuery, documentId),
        new Promise<never>((_, reject) => 
          setTimeout(() => reject(new Error('RAG timeout (30s)')), 30000)
        )
      ]);
      
      promptContext = ragResult.promptContext;
      citationMap = ragResult.citationMap;
      refusal = ragResult.refusal;
      console.log(`[AI Copilot] Step 1 complete - ${Object.keys(citationMap).length} citations`);
    } catch (ragError: any) {
      // Fail closed: retrieval failure is a refusal, never a
      // general-knowledge guess about the user's contract.
      console.error('[AI Copilot] RAG pipeline error:', ragError.message);
      refusal = 'retrieval_failed';
    }

    if (refusal || !promptContext) {
      const refusalText = refusal === 'retrieval_failed'
        ? 'I could not search this contract just now, so I will not guess. Please try again in a moment.'
        : 'NOT IN DOCUMENT: this contract does not contain information that answers that question.';
      await supabase.from('chat_messages').insert({
        document_id: documentId,
        role: 'assistant',
        content: refusalText,
      });
      // AI SDK data-stream protocol: one text part.
      return new Response(`0:${JSON.stringify(refusalText)}\n`, {
        headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Refusal': refusal || 'not_in_document' },
      });
    }

    // Build system prompt
    const systemPrompt = `You are ClauseGuard Copilot, an elite AI legal analyst with deep expertise in contract law, risk assessment, and legal negotiation strategy.

Your primary goal is to answer the user's questions about their contract accurately and precisely.

CORE GUIDELINES:
1. ALWAYS ground your answers in the provided DOCUMENT CONTEXT below. Do not hallucinate clauses.
2. After EVERY sentence that references the document, append the citation bracket e.g. [1], [2]. This is mandatory.
3. If the context doesn't answer the question, say: "This information is not present in the provided contract."
4. When asked about risks, provide actionable negotiation language — not just observations.
5. Use plain English. Your user may not be a lawyer.
6. Structure your answers with clear headings when the response is long.
7. Answer only from the DOCUMENT CONTEXT. Never use general legal knowledge as a substitute for a missing clause.

CONTEXT:
${promptContext}
`;

    // Create Groq model
    const groq = getGroqClient();
    const model = groq('llama-3.3-70b-versatile');

    console.log(`[AI Copilot] Step 2: Starting LLM stream...`);
    
    // Stream response
    const result = streamText({
      model: model,
      system: systemPrompt,
      messages: messages,
      temperature: 0.1,
      onFinish: async ({ text }) => {
        const { error } = await supabase.from('chat_messages').insert({
          document_id: documentId,
          role: 'assistant',
          content: text,
        });
        if (error) console.error('Failed to save assistant message:', error);
      },
    });

    console.log(`[AI Copilot] Step 3: Streaming response (${Date.now() - startTime}ms elapsed)`);
    
    const citationHeader = Buffer.from(JSON.stringify(
      Object.fromEntries(Object.entries(citationMap).map(([k, v]: [string, any]) => [k, {
        chunk_id: v.id, page_number: v.page_number, clause_title: v.clause_title,
        char_start: v.char_start, char_end: v.char_end,
      }]))
    )).toString('base64');
    return result.toDataStreamResponse({ headers: { 'X-Citation-Map': citationHeader } });

  } catch (error: any) {
    console.error('--- Chat API Error Log ---');
    console.error('Error Message:', error.message);
    console.error('Stack Trace:', error.stack);
    console.error('Duration:', Date.now() - startTime, 'ms');
    console.error('---------------------------');
    
    // Return error as JSON (not streaming)
    return NextResponse.json({ 
      error: 'The AI Copilot is temporarily unavailable. Please try again.'
    }, { status: 500 });
  }
}

// GET endpoint to retrieve chat history for a document
export async function GET(req: Request) {
  try {
    const { user, errorResponse } = await requireUser();
    if (errorResponse) return errorResponse;
    const { searchParams } = new URL(req.url);
    const documentId = searchParams.get('documentId');

    if (!documentId || !UUID_REGEX.test(documentId)) {
      return NextResponse.json({ error: 'Document ID is required' }, { status: 400 });
    }
    const owned = await getOwnedDocument(user.id, documentId);
    if (!owned) return notFoundResponse();

    const supabase = createAdminClient();
    
    const { data: messages, error } = await supabase
      .from('chat_messages')
      .select('role, content, created_at')
      .eq('document_id', documentId)
      .order('created_at', { ascending: true });

    if (error) {
      console.error('Error fetching chat messages:', error);
      return NextResponse.json({ error: 'Failed to fetch chat history' }, { status: 500 });
    }

    return NextResponse.json({ messages: messages || [] });
  } catch (error: any) {
    console.error('Error fetching chat history:', error);
    return NextResponse.json({ error: 'Failed to fetch chat history' }, { status: 500 });
  }
}