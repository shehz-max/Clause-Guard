import mammoth from 'mammoth'
import { preflightDocxZip, extractZipPartText, ZipPreflightError } from './zip-preflight.ts'

export interface ParsedDOCX {
  text: string
  pageCount: number | null
  paragraphs: string[]
  /** Ingestion caveats the UI must surface (skipped parts etc.). */
  warnings: string[]
  info: {
    title?: string
    author?: string
    subject?: string
    keywords?: string
    creator?: string
    lastModifiedBy?: string
    revision?: string
    created?: string
    modified?: string
  }
}

function decodeEntities(s: string): string {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&')
}

/** Plain text from mammoth HTML: one parse serves text + tables. */
export function htmlToText(html: string): string {
  const withBreaks = html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|h[1-6]|li|tr|table|blockquote)>/gi, '\n')
    .replace(/<\/t[dh]>/gi, ' | ')
  return decodeEntities(withBreaks.replace(/<[^>]+>/g, ''))
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').replace(/\s*\|\s*$/, '').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function tableRowsFromHtml(html: string): string[] {
  return [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map((row) =>
    [...row[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)]
      .map((cell) => decodeEntities(cell[1].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim())
      .join(' | ')
  ).filter(Boolean)
}

/** Text of a WordprocessingML part (header/footer/footnotes). */
function wordPartText(xml: string): string {
  if (!xml) return ''
  const withBreaks = xml
    .replace(/<w:tab[^>]*\/>/gi, ' ')
    .replace(/<w:br[^>]*\/>/gi, '\n')
    .replace(/<\/w:p>/gi, '\n')
  return decodeEntities(withBreaks.replace(/<[^>]+>/g, ''))
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n')
}

const OLE_MAGIC = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])

export async function parseDOCX(buffer: Buffer): Promise<ParsedDOCX> {
  // Encrypted DOCX and legacy .doc are OLE compound files, not ZIPs.
  // The old code called these "corrupted", which sent users in
  // circles; name the actual problem.
  if (buffer.subarray(0, 8).equals(OLE_MAGIC)) {
    throw new Error('This file is password protected or an older .doc file. Please upload an unprotected .docx copy.')
  }

  // Zip-bomb preflight BEFORE mammoth inflates anything: entry
  // count, uncompressed sizes and expansion ratio are checked from
  // the central directory alone.
  let entries
  try {
    entries = preflightDocxZip(buffer)
  } catch (error) {
    if (error instanceof ZipPreflightError) throw new Error(error.message)
    throw new Error('The file appears to be corrupted or not a valid DOCX')
  }

  let html: string
  try {
    // ONE mammoth parse. The old code ran extractRawText and
    // convertToHtml in parallel, doubling inflation memory on
    // exactly the hostile files that hurt most.
    const result = await mammoth.convertToHtml({ buffer })
    html = result.value
  } catch (error) {
    const message = error instanceof Error ? error.message : ''
    if (/password|encrypted/i.test(message)) {
      throw new Error('This DOCX is password protected. Please upload an unprotected copy.')
    }
    throw new Error('The file appears to be corrupted or not a valid DOCX')
  }

  const warnings: string[] = []
  const bodyText = htmlToText(html)
  const tableRows = tableRowsFromHtml(html)
  let text = tableRows.length
    ? `${bodyText}\n\n[TABLE ROWS]\n${tableRows.join('\n')}`
    : bodyText

  // Mammoth silently drops headers, footers, footnotes and
  // endnotes, which in contracts can carry defined terms, notice
  // addresses and qualifications. Extract them ourselves (capped
  // inflation) and append as labelled sections.
  const auxParts: { label: string; pattern: RegExp }[] = [
    { label: 'HEADER', pattern: /^word\/header\d*\.xml$/i },
    { label: 'FOOTER', pattern: /^word\/footer\d*\.xml$/i },
    { label: 'FOOTNOTES', pattern: /^word\/footnotes\.xml$/i },
    { label: 'ENDNOTES', pattern: /^word\/endnotes\.xml$/i },
  ]
  for (const { label, pattern } of auxParts) {
    const parts = extractZipPartText(buffer, entries, pattern)
    for (const part of parts) {
      const partText = wordPartText(part.xml)
      if (partText) {
        text += `\n\n[${label}]\n${partText}`
      } else if (part.xml === '') {
        warnings.push(`A document ${label.toLowerCase()} section could not be read and was skipped; check it manually before relying on answers.`)
      }
    }
  }

  text = text.replace(/\n{3,}/g, '\n\n').trim()
  const paragraphs = text.split('\n').map((p) => p.trim()).filter((p) => p.length > 0)
  const wordCount = text.split(/\s+/).filter(Boolean).length
  const estimatedPageCount = Math.max(1, Math.ceil(wordCount / 500))

  return {
    text,
    pageCount: estimatedPageCount,
    paragraphs,
    warnings,
    info: {}, // Mammoth doesn't expose metadata easily
  }
}

// Check if buffer is a valid DOCX (ZIP file starting with PK)
export function isValidDOCX(buffer: Buffer): boolean {
  return buffer.slice(0, 2).toString('hex') === '504b'
}
