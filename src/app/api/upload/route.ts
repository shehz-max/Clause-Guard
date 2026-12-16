import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import { parseDocument, getFileExtension } from '@/lib/parsers'
import { chunkDocument, chunkDocumentWithPages } from '@/lib/rag/chunker'
import { createEmbeddings } from '@/lib/rag/embeddings'
import { v4 as uuidv4 } from 'uuid'
import { runAnalysisPipeline } from '@/lib/analysis/pipeline'
import { waitUntil } from '@vercel/functions'
import { checkRateLimit, getClientIP, sanitizeFilename } from '@/lib/rate-limit'
import { requireUser } from '@/lib/auth/require-user'
import { EMBEDDING_DIMENSION } from '@/lib/gemini'
import { assessIngestion, normalizeForDuplicate } from '@/lib/ingestion-quality'

export const maxDuration = 60

export async function POST(request: NextRequest) {
  const uploadStartedAt = Date.now();
  try {
    // Containment/P0: upload requires a session and stamps the owner.
    const { user, errorResponse } = await requireUser()
    if (errorResponse) return errorResponse

    // Rate limiting
    const ip = getClientIP(request)
    const { allowed, resetIn } = checkRateLimit(`${ip}:upload`, { windowMs: 60000, maxRequests: 10 })
    if (!allowed) {
      return NextResponse.json(
        { error: 'Rate limit exceeded. Try again later.', retryAfter: Math.ceil(resetIn / 1000) },
        { status: 429 }
      )
    }

    const formData = await request.formData()
    const file = formData.get('file') as File

    if (!file) {
      return NextResponse.json(
        { error: 'No file provided' },
        { status: 400 }
      )
    }

    // Validate file type
    const safeName = sanitizeFilename(file.name) || 'contract';
    const extension = getFileExtension(safeName)
    if (!['pdf', 'docx'].includes(extension)) {
      return NextResponse.json(
        { error: 'Invalid file type. Only PDF and DOCX files are supported.' },
        { status: 400 }
      )
    }

    // Honest cap: the pipeline cannot process 50MB inside the function
    // window. 10MB provisional until staging proves a higher cap.
    const maxSize = 10 * 1024 * 1024
    if (file.size > maxSize) {
      return NextResponse.json(
        { error: 'File too large. Maximum size is 10MB.' },
        { status: 400 }
      )
    }

    const supabase = createAdminClient()

    // Convert file to buffer
    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)

    // Parse document
    let parsedDoc
    try {
      const fileType = extension === 'pdf' ? 'pdf' : 'docx'
      parsedDoc = await parseDocument(buffer, fileType)
    } catch (error) {
      return NextResponse.json(
        { error: error instanceof Error ? error.message : 'Failed to parse document' },
        { status: 400 }
      )
    }

    // Reject scanned/empty/tiny documents up front: zero-chunk
    // "success" is a dead end, not a processed contract.
    const extractedText = (parsedDoc.text || '').trim()
    if (extractedText.length > 1500000) {
      return NextResponse.json(
        { error: 'This document is too large to process. Please split it into smaller contracts.' },
        { status: 413 }
      )
    }
    if (extractedText.length < 400) {
      return NextResponse.json(
        { error: 'Could not read enough text from this file. Scanned or empty documents are not supported yet; please upload a text-based PDF or DOCX.' },
        { status: 400 }
      )
    }

    const ingestion = assessIngestion(parsedDoc.text, 'pages' in parsedDoc.raw ? (parsedDoc.raw as any).pages : []);
    const { data: existingDocs } = await (supabase.from('documents') as any).select('id, filename, raw_text, created_at').eq('user_id', user.id).eq('filename', safeName);
    const duplicate = (existingDocs || []).find((d: any) => normalizeForDuplicate(d.raw_text || '') === normalizeForDuplicate(parsedDoc.text));
    if (duplicate) return NextResponse.json({ error: 'This exact contract is already in your workspace.', documentId: duplicate.id, duplicate: true, ingestion }, { status: 409 });
    const possibleVersion = (existingDocs || []).length > 0;

    // Create document record
    const documentId = uuidv4()
    const { error: docError } = await (supabase.from('documents') as any).insert({
      id: documentId,
      filename: safeName,
      file_type: extension === 'pdf' ? 'pdf' : 'docx',
      file_size_bytes: file.size,
      raw_text: parsedDoc.text,
      page_count: parsedDoc.pageCount,
      status: 'processing',
      user_id: user.id,
    })

    if (docError) {
      console.error('Error creating document:', docError)
      return NextResponse.json(
        { error: 'Failed to create document record' },
        { status: 500 }
      )
    }

    // Chunk the document
    let chunks
    if (extension === 'pdf' && 'pages' in parsedDoc.raw) {
      const pdfData = parsedDoc.raw as { pages: { text: string; pageNumber: number }[] }
      chunks = chunkDocumentWithPages(pdfData.pages, {
        targetTokens: 600,
        overlapTokens: 150,
        minChunkTokens: 100,
      })
    } else {
      chunks = chunkDocument(parsedDoc.text, {
        targetTokens: 600,
        overlapTokens: 150,
        minChunkTokens: 100,
      })
    }

    if (!chunks || chunks.length === 0) {
      await (supabase.from('documents') as any).delete().eq('id', documentId)
      return NextResponse.json(
        { error: 'Could not extract readable clauses from this file.' },
        { status: 400 }
      )
    }

    // Generate embeddings for chunks. Failure here must not leave an
    // orphan "processing" document behind.
    const chunkContents = chunks.map(c => c.content)
    console.log(`Indexing ${safeName}: ${parsedDoc.pageCount} pages, ${extractedText.length} chars, ${chunks.length} chunks`)
    let embeddings: number[][]
    try {
      embeddings = await createEmbeddings(chunkContents)
    } catch (embErr) {
      console.error(`Embedding failed for ${chunks.length} chunks:`, embErr instanceof Error ? embErr.message : embErr)
      await (supabase.from('documents') as any).delete().eq('id', documentId)
      return NextResponse.json(
        { error: 'Could not index this contract. Please try again in a moment.' },
        { status: 502 }
      )
    }
    // Dimension guard: never write vectors the database cannot search.
    if (embeddings.some((e) => !Array.isArray(e) || e.length !== EMBEDDING_DIMENSION)) {
      await (supabase.from('documents') as any).delete().eq('id', documentId)
      return NextResponse.json(
        { error: 'Embedding configuration mismatch. Upload is paused until this is fixed.' },
        { status: 503 }
      )
    }

    // Insert chunks with embeddings
    const chunkRecords = chunks.map((chunk, index) => ({
      document_id: documentId,
      content: chunk.content,
      chunk_index: chunk.chunkIndex,
      clause_title: chunk.clauseTitle,
      page_number: chunk.pageNumber,
      char_start: chunk.charStart,
      char_end: chunk.charEnd,
      token_count: chunk.tokenCount,
      embedding: embeddings[index],
      metadata: { clause_title: chunk.clauseTitle, page_number: chunk.pageNumber, ingestion_warnings: ingestion.warnings },
    }))

    // Batched insert: one giant insert of thousands of 1536-float
    // vectors is a multi-MB payload that times out on large docs.
    let chunksError: any = null
    for (let i = 0; i < chunkRecords.length; i += 100) {
      const { error } = await (supabase.from('chunks') as any).insert(chunkRecords.slice(i, i + 100))
      if (error) { chunksError = error; break }
    }

    if (chunksError) {
      console.error('Error inserting chunks:', chunksError)
      // No orphan rows: a failed upload leaves nothing behind.
      await (supabase.from('documents') as any).delete().eq('id', documentId)

      return NextResponse.json(
        { error: 'Failed to process document chunks. Please try again.' },
        { status: 500 }
      )
    }

    // [Professional Best Practice]
    // Use waitUntil to ensure the background task completes reliably 
    // without blocking the immediate response to the user.
    // Full-coverage analysis runs in resumable background slices
    // chained through /api/analyze/continue; this first slice only
    // needs the origin to chain from. It is no longer squeezed into
    // the remainder of the upload window.
    waitUntil(
      runAnalysisPipeline(documentId, { origin: new URL(request.url).origin }).catch(err => {
        console.error(`Background analysis failed for ${documentId}:`, err);
      })
    );

    return NextResponse.json({
      success: true,
      documentId,
      // Indexed = Ask works NOW; detailed analysis is progressive
      // background work with an instant extractive preview.
      ask_ready: true,
      chunks: chunks.length,
      indexed_in_ms: Date.now() - uploadStartedAt,
      message: possibleVersion ? 'Document uploaded as a possible new version of an existing filename. Processing started.' : 'Document uploaded and processing started',
      possibleVersion,
      ingestion,
    })
  } catch (error) {
    console.error('Upload error:', error)
    return NextResponse.json(
      { error: 'Upload failed. Please try again.' },
      { status: 500 }
    )
  }
}
