import { generateText } from 'ai';
import { createGroq } from '@ai-sdk/groq';
import { processRagQuery } from '../../../lib/rag/retriever';
import { toPersistedCitations, validateAnswerCitations, type PersistedCitation } from '../../../lib/rag/citations';
import { stripMarkdown } from '@/lib/text/markdown';
import { buildRefusalText, type CheckedSection } from '../../../lib/rag/refusal';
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

// Persist an assistant message with its citation map, so citations
// survive a refresh pointing at the exact chunk they were issued for.
// Falls back to a citation-less insert if the citations column is not
// present yet (migration 010), so the message itself is never lost.
async function insertAssistantMessage(
  supabase: ReturnType<typeof createAdminClient>,
  documentId: string,
  content: string,
  citations: PersistedCitation[],
) {
  const { error } = await supabase.from('chat_messages').insert({
    document_id: documentId,
    role: 'assistant',
    content,
    citations,
  });
  if (!error) return;
  console.error('Failed to save assistant message with citations, retrying without:', error);
  const { error: retryError } = await supabase.from('chat_messages').insert({
    document_id: documentId,
    role: 'assistant',
    content,
  });
  if (retryError) console.error('Failed to save assistant message:', retryError);
}

function citationHeaderValue(citations: PersistedCitation[]): string {
  return Buffer.from(JSON.stringify(
    Object.fromEntries(citations.map((c) => [String(c.citation_number), {
      chunk_id: c.chunk_id, page_number: c.page_number, clause_title: c.clause_title,
      char_start: c.char_start, char_end: c.char_end,
    }]))
  )).toString('base64');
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
    let checkedSections: CheckedSection[] = [];
    let closestClause: any = null;
    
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
      checkedSections = ragResult.checkedSections;
      closestClause = ragResult.closestClause;
      console.log(`[AI Copilot] Step 1 complete - ${Object.keys(citationMap).length} citations`);
    } catch (ragError: any) {
      // Fail closed: retrieval failure is a refusal, never a
      // general-knowledge guess about the user's contract.
      console.error('[AI Copilot] RAG pipeline error:', ragError.message);
      refusal = 'retrieval_failed';
    }

    if (refusal || !promptContext) {
      // A not-in-document refusal shows which sections were checked and
      // cites the nearest clause as [1]; a retrieval failure claims
      // neither, because the search never completed.
      const refusalCitations = refusal === 'retrieval_failed'
        ? []
        : toPersistedCitations(citationMap);
      const refusalText = refusal === 'retrieval_failed'
        ? 'I could not search this contract just now, so I will not guess. Please try again in a moment.'
        : buildRefusalText(checkedSections, closestClause);
      await insertAssistantMessage(supabase, documentId, refusalText, refusalCitations);
      // AI SDK data-stream protocol: one text part.
      const headers: Record<string, string> = {
        'Content-Type': 'text/plain; charset=utf-8',
        'X-Refusal': refusal || 'not_in_document',
      };
      if (refusalCitations.length > 0) {
        headers['X-Citation-Map'] = citationHeaderValue(refusalCitations);
      }
      return new Response(`0:${JSON.stringify(refusalText)}\n`, { headers });
    }

    // Build system prompt. The excerpts are the only evidence. The
    // model must not add legal conclusions, market practice, advice or
    // negotiation language that the contract itself does not contain.
    const systemPrompt = `You are ClauseGuard, a contract search assistant. You are not a lawyer and you do not provide legal advice.

Answer the latest question using only the numbered DOCUMENT CONTEXT excerpts below.
Rules:
1. Every factual sentence must end with a citation marker such as [1] that points to the excerpt supporting that exact sentence.
2. Do not infer legal effect, enforceability, fairness, market practice or what a party should do. If the excerpts do not state it, do not say it.
3. Do not use conversation history as evidence about this contract.
4. Quote or closely paraphrase the excerpt; do not add parties, dates, amounts, duties or exceptions that are absent.
5. If the excerpts do not answer the question, reply exactly: "This information is not present in the provided contract."
6. Plain text only. No markdown, headings, bold, italics, tables or bullet markers.

CONTEXT:
${promptContext}
`;

    const groq = getGroqClient();
    const model = groq('openai/gpt-oss-120b');

    // Generate before responding so citations can be validated. Streaming
    // an unchecked answer would let phantom citations/legal inference
    // reach the user before any gate could reject it.
    const askModel = async (extra: string) => {
      const { text } = await generateText({
        model,
        system: systemPrompt + extra,
        // Only the latest question is sent: prior assistant text is not
        // evidence and must not contaminate retrieval-grounded answers.
        messages: [{ role: 'user', content: userQuery }],
        temperature: 0,
        maxTokens: 700,
      });
      return validateAnswerCitations(stripMarkdown(text), Object.keys(citationMap).length);
    };
    let validation = await askModel('');
    if (!validation.valid) {
      // One stricter retry before refusing: a missing citation marker
      // is a formatting slip, not proof the clause is absent.
      validation = await askModel('\nIMPORTANT: End EVERY sentence with its citation marker, for example [1]. No sentence without a marker.');
    }
    const answerText = validation.valid
      ? validation.text
      : 'I could not verify a cited answer from this contract, so I will not guess. Please try asking about a specific clause.';
    const answerCitations = validation.valid
      ? toPersistedCitations(citationMap).filter((c) => validation.citedNumbers.includes(c.citation_number))
      : [];
    await insertAssistantMessage(supabase, documentId, answerText, answerCitations);

    const headers: Record<string, string> = {
      'Content-Type': 'text/plain; charset=utf-8',
      ...(validation.valid ? {} : { 'X-Refusal': 'citation_validation_failed' }),
    };
    if (answerCitations.length > 0) {
      headers['X-Citation-Map'] = citationHeaderValue(answerCitations);
    }
    return new Response(`0:${JSON.stringify(answerText)}\n`, { headers });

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
    
    let { data: messages, error } = await supabase
      .from('chat_messages')
      .select('id, role, content, citations, created_at')
      .eq('document_id', documentId)
      .order('created_at', { ascending: true })
      .limit(200);

    if (error) {
      // citations column not applied yet (migration 010): history still
      // loads, just without citation maps. Never invent a map.
      const fallback = await supabase
        .from('chat_messages')
        .select('id, role, content, created_at')
        .eq('document_id', documentId)
        .order('created_at', { ascending: true })
        .limit(200);
      messages = fallback.data as typeof messages;
      error = fallback.error;
    }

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