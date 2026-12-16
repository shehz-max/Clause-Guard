import { parsePDF, isValidPDF } from './pdf-parser.ts'
import type { ParsedPDF } from './pdf-parser.ts'
import { parseDOCX, isValidDOCX } from './docx-parser.ts'
import type { ParsedDOCX } from './docx-parser.ts'

export type { ParsedPDF, ParsedDOCX }

export interface ParsedDocument {
  text: string
  pageCount: number | null
  fileType: 'pdf' | 'docx'
  metadata: {
    title?: string
    author?: string
    [key: string]: string | undefined
  }
  /** Ingestion caveats the UI must surface to the user. */
  warnings: string[]
  // Raw parsed data for advanced use
  raw: ParsedPDF | ParsedDOCX
}

export async function parseDocument(
  buffer: Buffer,
  fileType: 'pdf' | 'docx'
): Promise<ParsedDocument> {
  if (fileType === 'pdf') {
    if (!isValidPDF(buffer)) {
      throw new Error(detectFileType(buffer) === 'docx'
        ? 'This file is a DOCX document with a .pdf name. Please rename it to .docx and upload again.'
        : 'Invalid PDF file. The file content does not match the .pdf extension.')
    }
    
    const parsed = await parsePDF(buffer)
    return {
      text: parsed.text,
      pageCount: parsed.pageCount,
      fileType: 'pdf',
      metadata: {
        title: parsed.info.title,
        author: parsed.info.author,
      },
      warnings: [],
      raw: parsed,
    }
  }

  if (fileType === 'docx') {
    if (!isValidDOCX(buffer)) {
      // Encrypted DOCX / legacy .doc (OLE) gets its precise message
      // from parseDOCX; a renamed PDF gets named here.
      if (detectFileType(buffer) === 'pdf') {
        throw new Error('This file is a PDF document with a .docx name. Please rename it to .pdf and upload again.')
      }
    }
    
    const parsed = await parseDOCX(buffer)
    return {
      text: parsed.text,
      pageCount: parsed.pageCount,
      fileType: 'docx',
      metadata: {
        title: parsed.info.title,
        author: parsed.info.author,
      },
      warnings: parsed.warnings,
      raw: parsed,
    }
  }

  throw new Error(`Unsupported file type: ${fileType}`)
}

// Auto-detect file type from buffer
export function detectFileType(buffer: Buffer): 'pdf' | 'docx' | null {
  if (isValidPDF(buffer)) return 'pdf'
  if (isValidDOCX(buffer)) return 'docx'
  return null
}

// Get file extension from filename
export function getFileExtension(filename: string): string {
  return filename.split('.').pop()?.toLowerCase() || ''
}

// Validate if file extension matches content
export function validateFileType(filename: string, buffer: Buffer): boolean {
  const ext = getFileExtension(filename)
  const detected = detectFileType(buffer)
  
  if (ext === 'pdf' && detected === 'pdf') return true
  if ((ext === 'docx' || ext === 'doc') && detected === 'docx') return true
  
  return false
}

export { isValidPDF, isValidDOCX }
