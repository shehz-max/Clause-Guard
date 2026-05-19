import { streamText } from 'ai';
import { models } from '../../../lib/groq';
import { processRagQuery } from '../../../lib/rag/retriever';
import { NextResponse } from 'next/server';
import { checkRateLimit, getClientIP } from '@/lib/rate-limit';
import { createAdminClient } from '@/lib/supabase/server';

// Allow streaming responses up to 60 seconds (quality model needs more time)
export const maxDuration = 60;

export async function POST(req: Request) {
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

    const body = await req.json();
    const { messages, documentId } = body;
    
    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json({ error: 'Messages are required' }, { status: 400 });
    }
    
    if (!documentId) {
      return NextResponse.json({ error: 'Document ID is required' }, { status: 400 });
    }

    // Validate documentId format
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(documentId)) {
      return NextResponse.json({ error: 'Invalid document ID format' }, { status: 400 });
    }

    const supabase = createAdminClient();

    // Save user message
    const userMessage = messages[messages.length - 1];
    if (userMessage.role === 'user') {
      await supabase.from('chat_messages').insert({
        document_id: documentId,
        role: 'user',
        content: userMessage.content,
      });
    }

    const latestMessage = messages[messages.length - 1];
    const userQuery = latestMessage.content;

    console.log(`[AI Copilot] Starting processing for Document: ${documentId}`);

    // Run RAG pipeline
    console.log(`[AI Copilot] Generating embeddings and retrieving context...`);
    const { promptContext, citationMap } = await processRagQuery(userQuery, documentId);
    console.log(`[AI Copilot] Context retrieved successfully (${Object.keys(citationMap).length} citations found).`);

    // Provide detailed instructions to the model on how to use citations
    console.log(`[AI Copilot] Initiating stream with preferred model...`);
    const systemPrompt = `You are ClauseGuard Copilot, an elite AI legal analyst with deep expertise in contract law, risk assessment, and legal negotiation strategy.

Your primary goal is to answer the user's questions about their contract accurately and precisely.

CORE GUIDELINES:
1. ALWAYS ground your answers in the provided DOCUMENT CONTEXT below. Do not hallucinate clauses.
2. After EVERY sentence that references the document, append the citation bracket e.g. [1], [2]. This is mandatory.
3. If the context doesn't answer the question, say: "This information is not present in the provided contract."
4. When asked about risks, provide actionable negotiation language — not just observations.
5. Use plain English. Your user may not be a lawyer.
6. Structure your answers with clear headings when the response is long.
7. If General Legal Knowledge Base (KB) items are provided, use them to contextualize best practices — but clearly distinguish them from the actual contract.

CONTEXT:
${promptContext}
`;

    // Create a response stream that also saves the assistant's message
    const result = streamText({
      model: models.quality,
      system: systemPrompt,
      messages: messages,
    });

    // Return streaming response
    // Note: In a full implementation, we'd use a TransformStream to capture the response
    // and save it to the database. For simplicity, we return the stream directly.
    return result.toDataStreamResponse();

  } catch (error: any) {
    console.error('--- Chat API Error Log ---');
    console.error('Error Message:', error.message);
    console.error('Stack Trace:', error.stack);
    console.error('---------------------------');
    
    // Return a readable error object
    return NextResponse.json({ 
      error: 'The AI Copilot is temporarily over-capacity. Please try again in 30 seconds.',
      details: error.message 
    }, { status: 500 });
  }
}

// GET endpoint to retrieve chat history for a document
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const documentId = searchParams.get('documentId');

    if (!documentId) {
      return NextResponse.json({ error: 'Document ID is required' }, { status: 400 });
    }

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