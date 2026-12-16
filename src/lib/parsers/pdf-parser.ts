import pdfParse from 'pdf-parse'

export interface ParsedPDF {
  text: string
  pageCount: number
  pages: { text: string; pageNumber: number }[]
  info: {
    title?: string
    author?: string
    subject?: string
    keywords?: string
    creator?: string
    producer?: string
    creationDate?: string
    modificationDate?: string
  }
}

export const PDF_UNREADABLE_MESSAGE =
  'We could not read this PDF. It may be corrupted or use an unsupported format. Please re-export it as a standard text-based PDF and try again.'
export const PDF_PASSWORD_MESSAGE =
  'This PDF is password protected. Please upload an unencrypted copy.'

/**
 * pdf-parse bundles an old pdf.js that ignores Buffer.byteOffset and reads
 * from the start of Node's shared Buffer pool, which surfaces as
 * "bad XRef entry" on perfectly valid small PDFs. Always hand it a fresh,
 * zero-offset Uint8Array copy. Also tolerate leading junk before the
 * %PDF header (allowed by the PDF spec within the first 1024 bytes).
 */
export function toPdfBytes(buffer: Buffer): Uint8Array {
  const headerOffset = buffer.subarray(0, 1024).indexOf('%PDF')
  const start = headerOffset > 0 ? headerOffset : 0
  return new Uint8Array(buffer.subarray(start))
}

export async function parsePDF(buffer: Buffer): Promise<ParsedPDF> {
  try {
    const data = await pdfParse(toPdfBytes(buffer) as any, {
      // Extract text from each page separately
      pagerender: function(pageData: any) {
        return pageData.getTextContent()
          .then(function(textContent: any) {
            let lastY = null
            let text = ''

            for (const item of textContent.items) {
              if (lastY !== item.transform[5] && lastY !== null) {
                text += '\n'
              }
              text += item.str
              lastY = item.transform[5]
            }

            // Form feed marks the page boundary: without it the
            // split below sees one page and every citation in a
            // multi-page contract is attributed to page 1.
            return text + '\f'
          })
      },
    })

    // Extract individual pages
    const pages: { text: string; pageNumber: number }[] = []

    // Re-parse to get individual page content
    const pageTexts = data.text.split(/\f/) // Form feed character separates pages

    for (let i = 0; i < data.numpages; i++) {
      const pageText = pageTexts[i] || ''
      pages.push({
        text: pageText.trim(),
        pageNumber: i + 1,
      })
    }

    return {
      text: data.text.replace(/\f/g, '\n\n').trim(),
      pageCount: data.numpages,
      pages,
      info: {
        title: data.info?.Title,
        author: data.info?.Author,
        subject: data.info?.Subject,
        keywords: data.info?.Keywords,
        creator: data.info?.Creator,
        producer: data.info?.Producer,
        creationDate: data.info?.CreationDate,
        modificationDate: data.info?.ModDate,
      },
    }
  } catch (error) {
    // Never leak raw parser errors (e.g. "bad XRef entry") to users.
    const message = error instanceof Error ? error.message : ''
    if (/password|encrypted/i.test(message)) {
      throw new Error(PDF_PASSWORD_MESSAGE)
    }
    throw new Error(PDF_UNREADABLE_MESSAGE)
  }
}

// Check if buffer is a valid PDF (header may sit within the first 1024 bytes)
export function isValidPDF(buffer: Buffer): boolean {
  return buffer.subarray(0, 1024).indexOf('%PDF') !== -1
}
