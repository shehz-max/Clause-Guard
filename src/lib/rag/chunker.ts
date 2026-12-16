export interface Chunk {
  content: string
  chunkIndex: number
  clauseTitle: string | null
  pageNumber: number | null
  charStart: number
  charEnd: number
  tokenCount: number
}

interface ChunkerOptions {
  targetTokens?: number
  overlapTokens?: number
  minChunkTokens?: number
}

// Simple token estimation (1 token ≈ 4 characters for English)
function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4)
}

// Detect if text is a legal clause heading
function isClauseHeading(text: string): boolean {
  const trimmed = text.trim()

  // Named legal divisions and numbered clauses; bare years are not headings.
  if (/^(Article|Clause|Section|Schedule|Annex|Appendix)\s+([0-9]+(\.[0-9]+)*|[IVX]+)\b/i.test(trimmed)) return true
  if (/^\d+(\.\d+)+[.:\s]/.test(trimmed)) return true
  if (/^\d+[.)]\s+[A-Z]/.test(trimmed)) return true

  // ALL CAPS headings (common in legal docs)
  if (trimmed.length <= 90 && /^[A-Z][A-Z0-9\s&/(),.'-]{3,}[A-Z0-9)]$/.test(trimmed) && !/[.;]$/.test(trimmed)) return true

  // Headings ending with colon
  if (/^[A-Z][A-Za-z\s&/()-]{2,60}:$/.test(trimmed)) return true

  return false
}

// A span of the original text. Chunks are built from spans so that
// charStart/charEnd always point at real offsets in the source text.
interface Span {
  start: number
  end: number
  clauseTitle: string | null
}

// Split text into clause sections at heading boundaries.
function splitIntoSections(text: string): Span[] {
  const boundaries: number[] = [0]
  const lines = text.split('\n')
  let charIndex = 0

  for (const line of lines) {
    if (charIndex > 0 && isClauseHeading(line)) {
      boundaries.push(charIndex)
    }
    charIndex += line.length + 1 // +1 for newline
  }
  boundaries.push(text.length)

  const sections: Span[] = []
  for (let i = 0; i < boundaries.length - 1; i++) {
    const start = boundaries[i]
    const end = boundaries[i + 1]
    if (text.slice(start, end).trim().length === 0) continue
    // The heading, if any, is the first line of the section. The
    // preamble before the first heading has no title (honest null).
    const firstLine = text.slice(start, end).split('\n').find(l => l.trim().length > 0) ?? ''
    sections.push({
      start,
      end,
      clauseTitle: isClauseHeading(firstLine) ? firstLine.trim() : null,
    })
  }
  return sections
}

// Find a cut point at or before `limit` (absolute offset), preferring a
// paragraph break, then a sentence end, then whitespace. Never cuts
// before `floor`, so progress is always made.
function findCutPoint(text: string, floor: number, limit: number): number {
  const window = text.slice(floor, limit)

  const paragraph = window.lastIndexOf('\n\n')
  if (paragraph > 0) return floor + paragraph

  const sentence = Math.max(
    window.lastIndexOf('. '),
    window.lastIndexOf('.\n'),
    window.lastIndexOf('; '),
  )
  if (sentence > 0) return floor + sentence + 1

  const space = Math.max(window.lastIndexOf(' '), window.lastIndexOf('\n'))
  if (space > 0) return floor + space

  return limit // one unbroken token longer than the target: hard cut
}

// Split one oversized section into target-sized pieces. Every piece
// keeps the section's clause title, and consecutive pieces overlap so a
// condition straddling a cut is retrievable from either side.
function splitOversizedSection(
  text: string,
  section: Span,
  targetChars: number,
  overlapChars: number,
): Span[] {
  const pieces: Span[] = []
  let start = section.start

  while (section.end - start > targetChars) {
    // Cut no earlier than halfway, so overlap can never stall progress.
    const floor = start + Math.floor(targetChars / 2)
    const cut = findCutPoint(text, floor, start + targetChars)
    pieces.push({ start, end: cut, clauseTitle: section.clauseTitle })

    // Next piece re-reads the overlap tail, snapped forward to a word
    // boundary so it does not start mid-word.
    let next = Math.max(cut - overlapChars, start + 1)
    while (next < cut && !/\s/.test(text[next - 1])) next++
    start = next
  }

  if (text.slice(start, section.end).trim().length > 0) {
    pieces.push({ start, end: section.end, clauseTitle: section.clauseTitle })
  }
  return pieces
}

// Main chunking function with clause-aware splitting.
//
// Guarantees (P0 audit fixes):
// - The final partial chunk is always kept, however small: a short
//   governing-law / signature tail is never silently dropped.
// - A single section larger than the target is split at paragraph /
//   sentence bounds instead of becoming one diluted mega-chunk.
// - Chunk content is a slice of the original text, so offsets are real.
export function chunkDocument(
  text: string,
  options: ChunkerOptions = {}
): Chunk[] {
  const {
    targetTokens = 600,
    overlapTokens = 150,
    minChunkTokens = 100,
  } = options

  const targetChars = targetTokens * 4
  const overlapChars = Math.min(overlapTokens * 4, Math.floor(targetChars / 2))
  const minChunkChars = minChunkTokens * 4

  if (text.trim().length === 0) return []

  // Sections, with oversized ones pre-split into target-sized pieces.
  const spans: Span[] = []
  for (const section of splitIntoSections(text)) {
    if (section.end - section.start > targetChars) {
      spans.push(...splitOversizedSection(text, section, targetChars, overlapChars))
    } else {
      spans.push(section)
    }
  }

  // Greedily pack consecutive spans up to the target size. Packing only
  // joins whole sections/pieces, so a clause never loses its heading.
  const packed: Span[] = []
  let current: Span | null = null
  for (const span of spans) {
    if (!current) {
      current = { ...span }
    } else if (
      span.end - current.start <= targetChars &&
      // Never pack distinct titled clauses together: the chunk title
      // and citation would describe only the first clause while the
      // text (and answer) could come from a later one.
      (!span.clauseTitle || !current.clauseTitle || span.clauseTitle === current.clauseTitle)
    ) {
      current.end = span.end
      current.clauseTitle = current.clauseTitle || span.clauseTitle
    } else {
      packed.push(current)
      current = { ...span }
    }
  }
  if (current) packed.push(current)

  // A tiny tail (e.g. signatures) merges into the previous chunk when
  // that stays near target; otherwise it stands as its own chunk.
  // Either way it is kept — never dropped.
  if (packed.length > 1) {
    const last = packed[packed.length - 1]
    const prev = packed[packed.length - 2]
    const lastLength = text.slice(last.start, last.end).trim().length
    if (lastLength < minChunkChars && (!last.clauseTitle || !prev.clauseTitle || last.clauseTitle === prev.clauseTitle) && last.end - prev.start <= targetChars + minChunkChars) {
      prev.end = last.end
      packed.pop()
    }
  }

  return packed.map((span, idx) => {
    const raw = text.slice(span.start, span.end)
    const leadingWs = raw.length - raw.trimStart().length
    const content = raw.trim()
    return {
      content,
      chunkIndex: idx,
      clauseTitle: span.clauseTitle,
      pageNumber: null, // Will be set later if page info available
      charStart: span.start + leadingWs,
      charEnd: span.start + leadingWs + content.length,
      tokenCount: estimateTokens(content),
    }
  })
}

// Chunk text with page information (for PDFs)
export function chunkDocumentWithPages(
  pages: { text: string; pageNumber: number }[],
  options?: ChunkerOptions
): Chunk[] {
  const fullText = pages.map(p => p.text).join('\n\n')
  const chunks = chunkDocument(fullText, options)

  // Page of the chunk's first character (a chunk spanning a page break
  // is attributed to the page it starts on).
  const pageStarts: { start: number; end: number; pageNumber: number }[] = []
  let offset = 0
  for (const page of pages) {
    pageStarts.push({ start: offset, end: offset + page.text.length, pageNumber: page.pageNumber })
    offset += page.text.length + 2 // +2 for \n\n
  }

  return chunks.map(chunk => {
    const page = pageStarts.find(p => chunk.charStart >= p.start && chunk.charStart < p.end)
      ?? pageStarts[pageStarts.length - 1]
    return page ? { ...chunk, pageNumber: page.pageNumber } : chunk
  })
}
