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

// Detect if text is a legal clause heading.
//
// Hardened after the brutal test: fee-table / money lines were
// becoming clause titles ("TOTAL USD 500,000", "1. USD 500,000",
// "3.5 million") and exploding one contract into hundreds of
// chunks. A heading names a topic; a line carrying an amount, a
// percentage or a table row is content, however it is numbered or
// capitalised. Rejecting it as a heading only packs it into the
// surrounding clause, which is where it belongs.
const MONEY_OR_MEASURE =
  /[$€£¥₹]\s?\d|\b(USD|EUR|GBP|PKR|AED|SAR|INR)\s?\d|\d{1,3}(,\d{3})+|\d+(\.\d+)?\s?%|\b\d+(\.\d+)?\s?(million|billion|thousand)\b/i;

export function isClauseHeading(text: string): boolean {
  const trimmed = text.trim()
  if (!trimmed) return false
  // Table rows and amount/measure lines are never headings.
  if (trimmed.includes('|') || trimmed.includes('=')) return false
  if (MONEY_OR_MEASURE.test(trimmed)) return false
  // European-style grouped amounts ("2.500.000") mimic sub-clause
  // numbering; a real sub-clause has at most short numeric segments
  // followed by words.
  if (/^\d{1,3}(\.\d{3})+\b/.test(trimmed)) return false
  // Mostly digits = a figure, not a title (clause number aside).
  const digits = (trimmed.match(/\d/g) || []).length
  if (digits > 0 && digits / trimmed.replace(/\s/g, '').length > 0.35) return false

  // Named legal divisions and numbered clauses; bare years are not headings.
  if (/^(Article|Clause|Section|Schedule|Annex|Appendix)\s+([0-9]+(\.[0-9]+)*|[IVX]+)\b/i.test(trimmed)) return true
  // Dotted sub-clause: number, then a real word (not another figure).
  if (/^\d+(\.\d+)+[.:\s]+[A-Za-z]{2,}/.test(trimmed)) return true
  if (/^\d+[.)]\s+[A-Z]/.test(trimmed)) return true
  // Unnumbered heading styles are short by nature; a long line is
  // body text even when capitalised or colon-terminated.
  if (trimmed.length > 120) return false

  // ALL CAPS headings (common in legal docs), but a capitalised
  // amount line is not one: no long digit runs.
  if (trimmed.length <= 90 && !/\d{4,}/.test(trimmed) &&
      /^[A-Z][A-Z0-9\s&/(),.'-]{3,}[A-Z0-9)]$/.test(trimmed) && !/[.;]$/.test(trimmed)) return true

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
  // Top-level clause this span belongs to ("clause 20", "schedule 3").
  // Sub-clauses 20.1-20.7 share parent "clause 20" and may pack into
  // one chunk titled by the parent heading; distinct top-level
  // clauses never pack together.
  parentKey: string | null
  // Span is only a heading line (e.g. "8. Warranties" with the body in
  // the following sub-clauses). Heading-only spans pack forward so
  // they never become useless heading-only chunks/embeddings.
  headingOnly: boolean
  // Schedule/annex heading in force for this span, so Schedule 3
  // sub-clauses 3.1-3.5 are titled by Schedule 3, not Clause 3.
  contextTitle: string | null
}

function parentKeyOf(title: string | null): string | null {
  if (!title) return null
  const named = title.match(/^(Schedule|Annex|Appendix|Article|Clause|Section)\s+([0-9]+|[IVX]+)\b/i)
  if (named) return `${named[1].toLowerCase()} ${named[2].toLowerCase()}`
  const numbered = title.match(/^(\d+)(?:\.\d+)*[.)\s]/)
  if (numbered) return `clause ${numbered[1]}`
  return null
}

function isTopLevelHeading(title: string | null): boolean {
  if (!title) return false
  if (/^(Schedule|Annex|Appendix)\s+([0-9]+|[IVX]+)\b/i.test(title)) return true
  return /^\d+[.)]\s+[A-Z]/.test(title)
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
    const clauseTitle = isClauseHeading(firstLine) ? firstLine.trim() : null
    const body = text.slice(start, end).trim()
    sections.push({
      start,
      end,
      clauseTitle,
      parentKey: parentKeyOf(clauseTitle),
      headingOnly: !!clauseTitle && body === clauseTitle,
      contextTitle: null,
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
    pieces.push({ start, end: cut, clauseTitle: section.clauseTitle, parentKey: section.parentKey, headingOnly: false, contextTitle: section.contextTitle })

    // Next piece re-reads the overlap tail, snapped forward to a word
    // boundary so it does not start mid-word.
    let next = Math.max(cut - overlapChars, start + 1)
    while (next < cut && !/\s/.test(text[next - 1])) next++
    start = next
  }

  if (text.slice(start, section.end).trim().length > 0) {
    pieces.push({ start, end: section.end, clauseTitle: section.clauseTitle, parentKey: section.parentKey, headingOnly: false, contextTitle: section.contextTitle })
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
  const sections = splitIntoSections(text)
  // Parent heading titles ("20. Termination") for sub-clause groups,
  // and schedule context so Schedule 3 sub-clauses are not titled by
  // the unrelated Clause 3 heading.
  const parentTitles = new Map<string, string>()
  let scheduleContext: string | null = null
  for (const section of sections) {
    if (section.clauseTitle && /^(Schedule|Annex|Appendix)\s+/i.test(section.clauseTitle)) {
      scheduleContext = section.clauseTitle
    } else if (isTopLevelHeading(section.clauseTitle)) {
      scheduleContext = null
    }
    section.contextTitle = scheduleContext
    if (section.parentKey && section.clauseTitle && isTopLevelHeading(section.clauseTitle)) {
      parentTitles.set(section.parentKey, section.clauseTitle)
    }
  }
  const spans: Span[] = []
  for (const section of sections) {
    if (section.end - section.start > targetChars) {
      spans.push(...splitOversizedSection(text, section, targetChars, overlapChars))
    } else {
      spans.push(section)
    }
  }

  // Greedily pack consecutive spans up to the target size. Packing only
  // joins whole sections/pieces, so a clause never loses its heading.
  // Distinct top-level clauses never pack together: the chunk title
  // and citation would describe only the first clause while the text
  // (and answer) could come from a later one. Sub-clauses of the same
  // parent (20.1-20.7) DO pack, titled by the parent heading — one
  // chunk per sub-clause exploded a 14-page contract into 164 chunks
  // and blew the embedding provider's per-minute quota on upload.
  const canPack = (current: Span, span: Span): boolean => {
    if (span.end - current.start > targetChars) return false
    if (!span.clauseTitle || !current.clauseTitle) return true
    if (span.clauseTitle === current.clauseTitle) return true
    if (current.headingOnly) return true
    // Sentence fragments split by a line break ("Clause 16 or Clause
    // 17.4.") belong to the previous chunk, not a chunk of their own.
    if (span.headingOnly && span.clauseTitle && !isTopLevelHeading(span.clauseTitle)
      && span.clauseTitle.endsWith('.') && span.end - span.start < 120) return true
    if (current.parentKey && span.parentKey && current.parentKey === span.parentKey) return true
    // Sub-clauses under a schedule heading pack with that heading's group.
    if (current.contextTitle && span.contextTitle && current.contextTitle === span.contextTitle) return true
    return false
  }
  const packed: Span[] = []
  let current: Span | null = null
  for (const span of spans) {
    if (!current) {
      current = { ...span }
    } else if (canPack(current, span)) {
      const wasHeadingOnly = current.headingOnly
      current.end = span.end
      current.headingOnly = false
      if (!wasHeadingOnly && current.parentKey && parentTitles.has(current.parentKey)
        && current.clauseTitle && !isTopLevelHeading(current.clauseTitle) && !current.contextTitle) {
        current.clauseTitle = parentTitles.get(current.parentKey)!
      }
      if (wasHeadingOnly && current.clauseTitle) {
        // Heading titles the group it introduces.
      } else {
        current.clauseTitle = current.clauseTitle || span.clauseTitle
      }
      current.parentKey = current.parentKey || span.parentKey
      current.contextTitle = current.contextTitle || span.contextTitle
    } else {
      packed.push(current)
      current = { ...span }
    }
  }
  if (current) packed.push(current)
  // A group that starts mid-clause (parent heading packed into the
  // previous chunk) is still titled by its parent heading.
  for (const span of packed) {
    if (span.contextTitle && span.clauseTitle && /^\d+\.\d+/.test(span.clauseTitle)) {
      span.clauseTitle = span.contextTitle
    } else if (span.parentKey && parentTitles.has(span.parentKey)
      && span.clauseTitle && !isTopLevelHeading(span.clauseTitle)) {
      span.clauseTitle = parentTitles.get(span.parentKey)!
    }
  }

  // A tiny tail (e.g. signatures) merges into the previous chunk when
  // that stays near target; otherwise it stands as its own chunk.
  // Either way it is kept — never dropped.
  if (packed.length > 1) {
    const last = packed[packed.length - 1]
    const prev = packed[packed.length - 2]
    const lastLength = text.slice(last.start, last.end).trim().length
    if (lastLength < minChunkChars && (!last.clauseTitle || !prev.clauseTitle || last.clauseTitle === prev.clauseTitle || (last.parentKey && last.parentKey === prev.parentKey)) && last.end - prev.start <= targetChars + minChunkChars) {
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
