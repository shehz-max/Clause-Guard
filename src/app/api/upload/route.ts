import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import { parseDocument, getFileExtension } from '@/lib/parsers'
import { chunkDocument, chunkDocumentWithPages } from '@/lib/rag/chunker'
import { createEmbeddings } from '@/lib/rag/embeddings'
import { v4 as uuidv4 } from 'uuid'
import { runAnalysisPipeline } from '@/lib/analysis/pipeline'
import { waitUntil } from '@vercel/functions'
import { checkRateLimit, getClientIP, sanitizeFilename } from '@/lib/rate-limit'
import { checkUserRateLimit, USER_RATE_LIMITS } from '@/lib/rate-limit-db'
import { requireUser, isMissingSchemaError } from '@/lib/auth/require-user'
import { EMBEDDING_DIMENSION } from '@/lib/gemini'
import { assessIngestion, contentHash, normalizeForDuplicate } from '@/lib/ingestion-quality'
import {
  MAX_UPLOAD_BYTES,
  MULTIPART_OVERHEAD_BYTES,
  MAX_EXTRACTED_CHARS,
  MAX_PAGES,
  MAX_CHUNKS,
  MIN_EXTRACTED_CHARS,
  TOO_LARGE_MESSAGE,
  fileTooLargeMessage,
} from '@/lib/upload-limits'

export const maxDuration = 60

export async function POST(request: NextRequest) {
  const uploadStartedAt = Date.now();
  try {
    // Containment/P0: upload requires a session and stamps the owner.
    const { user, errorResponse } = await requireUser()
    if (errorResponse) return errorResponse

    const supabase = createAdminClient()

    // Rate limiting: per-IP in-memory first line, then durable
    // per-user quotas (migration 013; in-memory per-user fallback
    // until it is applied).
    const ip = getClientIP(request)
    const { allowed, resetIn } = checkRateLimit(`${ip}:upload`, { windowMs: 60000, maxRequests: 10 })
    if (!allowed) {
      return NextResponse.json(
        { error: 'Rate limit exceeded. Try again later.', retryAfter: Math.ceil(resetIn / 1000) },
        { status: 429 }
      )
    }
    for (const quota of [USER_RATE_LIMITS.uploadPerMinute, USER_RATE_LIMITS.uploadPerDay]) {
      const result = await checkUserRateLimit(supabase, user.id, quota.bucket, quota.limit, quota.windowSeconds)
      if (!result.allowed) {
        return NextResponse.json(
          { error: 'Upload limit reached for your account. Try again later.', retryAfter: result.retryAfterSeconds },
          { status: 429 }
        )
      }
    }

    // Size check BEFORE buffering where possible: Content-Length
    // lets us reject an oversized body without reading it. When the
    // header is absent the platform body cap and the file.size
    // check below are the backstops.
    const contentLength = Number(request.headers.get('content-length'))
    if (Number.isFinite(contentLength) && contentLength > MAX_UPLOAD_BYTES + MULTIPART_OVERHEAD_BYTES) {
      return NextResponse.json({ error: fileTooLargeMessage() }, { status: 413 })
    }

    const formData = await request.formData()
    const file = formData.get('file') as File

    if (!file || typeof file === 'string') {
      return NextResponse.json(
        { error: 'No file provided' },
        { status: 400 }
      )
    }

    // Filename: basename, extension preserved through truncation.
    const extension = getFileExtension(file.name)
    if (!['pdf', 'docx'].includes(extension)) {
      return NextResponse.json(
        { error: 'Invalid file type. Only PDF and DOCX files are supported.' },
        { status: 400 }
      )
    }
    const safeName = sanitizeFilename(file.name) || `contract.${extension}`

    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json({ error: fileTooLargeMessage() }, { status: 413 })
    }
    if (file.size === 0) {
      return NextResponse.json({ error: 'This file is empty.' }, { status: 400 })
    }

    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)

    // Parse document (DOCX zip-bomb preflight runs inside, before
    // any inflation; magic bytes are checked against extension).
    let parsedDoc
    try {
      parsedDoc = await parseDocument(buffer, extension === 'pdf' ? 'pdf' : 'docx')
    } catch (error) {
      return NextResponse.json(
        { error: error instanceof Error ? error.message : 'Failed to parse document' },
        { status: 400 }
      )
    }

    // Honest interim caps (upload-limits.ts): what the synchronous
    // indexing pipeline can actually finish today.
    const extractedText = (parsedDoc.text || '').trim()
    if (extractedText.length > MAX_EXTRACTED_CHARS ||
        (parsedDoc.pageCount !== null && parsedDoc.pageCount > MAX_PAGES)) {
      return NextResponse.json({ error: TOO_LARGE_MESSAGE }, { status: 413 })
    }
    if (extractedText.length < MIN_EXTRACTED_CHARS) {
      return NextResponse.json(
        { error: 'Could not read enough text from this file. Scanned or empty documents are not supported yet; please upload a text-based PDF or DOCX.' },
        { status: 400 }
      )
    }

    const ingestion = assessIngestion(
      parsedDoc.text,
      'pages' in parsedDoc.raw ? (parsedDoc.raw as any).pages : [],
      parsedDoc.warnings,
    )

    // Chunk BEFORE any database write or embedding spend, so the
    // chunk-count cap rejects chunk-explosion documents (thousands
    // of tiny clauses) for free.
    const chunks = extension === 'pdf' && 'pages' in parsedDoc.raw
      ? chunkDocumentWithPages((parsedDoc.raw as { pages: { text: string; pageNumber: number }[] }).pages, {
          targetTokens: 600,
          overlapTokens: 150,
          minChunkTokens: 100,
        })
      : chunkDocument(parsedDoc.text, {
          targetTokens: 600,
          overlapTokens: 150,
          minChunkTokens: 100,
        })

    if (!chunks || chunks.length === 0) {
      return NextResponse.json(
        { error: 'Could not extract readable clauses from this file.' },
        { status: 400 }
      )
    }
    if (chunks.length > MAX_CHUNKS) {
      return NextResponse.json({ error: TOO_LARGE_MESSAGE }, { status: 413 })
    }

    // Duplicate detection by content hash, not filename: renaming,
    // case or spacing changes cannot bypass it, and the unique
    // index (migration 013) closes the check-then-insert race.
    const hash = contentHash(parsedDoc.text)
    let hashColumnAvailable = true
    const { data: hashMatches, error: hashError } = await (supabase.from('documents') as any)
      .select('id, filename')
      .eq('user_id', user.id)
      .eq('content_hash', hash)
      .limit(1)
    if (hashError) {
      if (!isMissingSchemaError(hashError)) {
        console.error('Duplicate check failed:', hashError)
        return NextResponse.json({ error: 'Upload failed. Please try again.' }, { status: 500 })
      }
      hashColumnAvailable = false
    } else if (hashMatches && hashMatches.length > 0) {
      return NextResponse.json(
        { error: 'This exact contract is already in your workspace.', documentId: hashMatches[0].id, duplicate: true, ingestion },
        { status: 409 }
      )
    }

    // Possible new version: same filename, different content.
    // (Pre-migration fallback also does the old text comparison.)
    const { data: existingDocs } = await (supabase.from('documents') as any)
      .select(hashColumnAvailable ? 'id, filename' : 'id, filename, raw_text')
      .eq('user_id', user.id)
      .eq('filename', safeName)
    if (!hashColumnAvailable) {
      const duplicate = (existingDocs || []).find(
        (d: any) => normalizeForDuplicate(d.raw_text || '') === normalizeForDuplicate(parsedDoc.text)
      )
      if (duplicate) {
        return NextResponse.json(
          { error: 'This exact contract is already in your workspace.', documentId: duplicate.id, duplicate: true, ingestion },
          { status: 409 }
        )
      }
    }
    const possibleVersion = (existingDocs || []).length > 0

    // Create the document in 'indexing' state with the expected
    // chunk count recorded up front. indexed_at is set only after
    // every chunk batch lands; until then the indexing gate keeps
    // analysis/Ask from treating a fragment as the whole contract.
    const documentId = uuidv4()
    const baseRow = {
      id: documentId,
      filename: safeName,
      file_type: extension === 'pdf' ? 'pdf' : 'docx',
      file_size_bytes: file.size,
      raw_text: parsedDoc.text,
      page_count: parsedDoc.pageCount,
      user_id: user.id,
    }
    let docError: any = null
    if (hashColumnAvailable) {
      ;({ error: docError } = await (supabase.from('documents') as any).insert({
        ...baseRow,
        status: 'indexing',
        content_hash: hash,
        chunk_count: chunks.length,
        ingestion_warnings: ingestion.warnings,
      }))
      if (docError && isMissingSchemaError(docError)) {
        // Migration 013 partially applied: degrade to legacy row.
        hashColumnAvailable = false
        docError = null
      }
    }
    if (!hashColumnAvailable) {
      ;({ error: docError } = await (supabase.from('documents') as any).insert({
        ...baseRow,
        status: 'processing',
      }))
    }

    if (docError) {
      // Unique-index race: a concurrent upload of the same contract
      // won. Report the duplicate honestly instead of a 500.
      if (String(docError.code) === '23505') {
        const { data: winner } = await (supabase.from('documents') as any)
          .select('id')
          .eq('user_id', user.id)
          .eq('content_hash', hash)
          .maybeSingle()
        if (winner) {
          return NextResponse.json(
            { error: 'This exact contract is already in your workspace.', documentId: winner.id, duplicate: true, ingestion },
            { status: 409 }
          )
        }
      }
      console.error('Error creating document:', docError)
      return NextResponse.json(
        { error: 'Failed to create document record' },
        { status: 500 }
      )
    }

    // Failure cleanup: delete the row (children cascade). If even
    // that fails, mark it error so the gate never lets a partial
    // document be analysed as whole.
    const discardDocument = async () => {
      const { error } = await (supabase.from('documents') as any).delete().eq('id', documentId)
      if (error) {
        console.error(`Could not discard failed upload ${documentId}, marking error:`, error)
        await (supabase.from('documents') as any)
          .update({ status: 'error', error_message: 'Indexing did not complete. Please delete this contract and upload again.' })
          .eq('id', documentId)
      }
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
      await discardDocument()
      return NextResponse.json(
        { error: 'Could not index this contract. Please try again in a moment.' },
        { status: 502 }
      )
    }
    // Dimension guard: never write vectors the database cannot search.
    if (embeddings.length !== chunks.length ||
        embeddings.some((e) => !Array.isArray(e) || e.length !== EMBEDDING_DIMENSION)) {
      await discardDocument()
      return NextResponse.json(
        { error: 'Embedding configuration mismatch. Upload is paused until this is fixed.' },
        { status: 503 }
      )
    }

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
      await discardDocument()
      return NextResponse.json(
        { error: 'Failed to process document chunks. Please try again.' },
        { status: 500 }
      )
    }

    // Verify completeness before declaring the document whole:
    // every counted chunk must actually be in the table.
    const { count: storedChunks, error: countError } = await (supabase.from('chunks') as any)
      .select('id', { count: 'exact', head: true })
      .eq('document_id', documentId)
    if (countError || storedChunks !== chunks.length) {
      console.error(`Chunk count mismatch for ${documentId}: expected ${chunks.length}, stored ${storedChunks}`, countError)
      await discardDocument()
      return NextResponse.json(
        { error: 'Failed to process document chunks. Please try again.' },
        { status: 500 }
      )
    }

    // Indexing complete: flip to processing (analysis pending) and
    // stamp indexed_at. CAS on status so a concurrent delete/error
    // is not overwritten.
    if (hashColumnAvailable) {
      const { data: flipped, error: flipError } = await (supabase.from('documents') as any)
        .update({ status: 'processing', indexed_at: new Date().toISOString() })
        .eq('id', documentId)
        .eq('status', 'indexing')
        .select('id')
      if (flipError || !flipped || flipped.length === 0) {
        console.error(`Could not mark ${documentId} indexed:`, flipError)
        await discardDocument()
        return NextResponse.json(
          { error: 'Failed to process document chunks. Please try again.' },
          { status: 500 }
        )
      }
    }

    // Full-coverage analysis runs in resumable background slices
    // chained through /api/analyze/continue; this first slice only
    // needs the origin to chain from.
    waitUntil(
      runAnalysisPipeline(documentId, { origin: new URL(request.url).origin, deadlineMs: uploadStartedAt + 55000 }).catch(err => {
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
