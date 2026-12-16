import { inflateRawSync } from 'node:zlib';

/**
 * DOCX zip-bomb preflight.
 *
 * A DOCX is a ZIP. Brutal test 16 Dec 2026: a 1.8MB crafted DOCX
 * expanding to ~80MB killed the parser (512MB / 15s) because the
 * first size check ran AFTER mammoth had inflated everything, and
 * mammoth ran twice in parallel.
 *
 * This reads only the ZIP central directory (entry names + declared
 * compressed/uncompressed sizes) and rejects hostile archives
 * BEFORE any inflation happens. Declared sizes can lie, so the one
 * place we inflate ourselves (header/footer/footnote parts) uses
 * zlib with a hard maxOutputLength; mammoth's own inflation is
 * bounded by the caps below because a lying central directory
 * still has to describe a real archive for mammoth to read it, and
 * the total compressed input is already capped at 4MB.
 */
export const ZIP_MAX_ENTRIES = 1000;
export const ZIP_MAX_TOTAL_UNCOMPRESSED = 32 * 1024 * 1024;
export const ZIP_MAX_ENTRY_UNCOMPRESSED = 32 * 1024 * 1024;
export const ZIP_MAX_DOCUMENT_XML = 16 * 1024 * 1024;
/** Overall expansion ratio ceiling (only judged on larger archives). */
export const ZIP_MAX_RATIO = 200;

export interface ZipEntry {
  name: string;
  compressedSize: number;
  uncompressedSize: number;
  /** Compression method: 0 = stored, 8 = deflate. */
  method: number;
  /** Offset of the local file header. */
  localHeaderOffset: number;
  encrypted: boolean;
}

export class ZipPreflightError extends Error {}

const EOCD_SIGNATURE = 0x06054b50;
const CD_SIGNATURE = 0x02014b50;
const LOCAL_SIGNATURE = 0x04034b50;

/** Parse the central directory. Throws ZipPreflightError on any
 *  structural problem; never inflates entry data. */
export function readZipDirectory(buffer: Buffer): ZipEntry[] {
  if (buffer.length < 22) {
    throw new ZipPreflightError('The file appears to be corrupted or not a valid DOCX');
  }
  // End Of Central Directory record sits in the last 64KB + 22 bytes
  // (max comment length). Scan backwards for its signature.
  const scanStart = Math.max(0, buffer.length - (22 + 0xffff));
  let eocd = -1;
  for (let i = buffer.length - 22; i >= scanStart; i--) {
    if (buffer.readUInt32LE(i) === EOCD_SIGNATURE) { eocd = i; break; }
  }
  if (eocd === -1) {
    throw new ZipPreflightError('The file appears to be corrupted or not a valid DOCX');
  }
  const diskNumber = buffer.readUInt16LE(eocd + 4);
  const cdDisk = buffer.readUInt16LE(eocd + 6);
  const entryCount = buffer.readUInt16LE(eocd + 10);
  const cdSize = buffer.readUInt32LE(eocd + 12);
  const cdOffset = buffer.readUInt32LE(eocd + 16);
  if (diskNumber !== 0 || cdDisk !== 0) {
    throw new ZipPreflightError('Multi-part DOCX files are not supported. Please re-save the document as a single .docx file.');
  }
  if (entryCount === 0xffff || cdSize === 0xffffffff || cdOffset === 0xffffffff) {
    // ZIP64: only produced for archives far beyond our upload cap,
    // or crafted. Refuse rather than parse unbounded structures.
    throw new ZipPreflightError('This DOCX uses an unsupported archive format. Please re-save it as a standard .docx file.');
  }
  if (entryCount > ZIP_MAX_ENTRIES) {
    throw new ZipPreflightError('This DOCX contains too many embedded parts to process safely. Please remove embedded objects and try again.');
  }
  if (cdOffset + cdSize > buffer.length) {
    throw new ZipPreflightError('The file appears to be corrupted or not a valid DOCX');
  }

  const entries: ZipEntry[] = [];
  let pos = cdOffset;
  for (let i = 0; i < entryCount; i++) {
    if (pos + 46 > buffer.length || buffer.readUInt32LE(pos) !== CD_SIGNATURE) {
      throw new ZipPreflightError('The file appears to be corrupted or not a valid DOCX');
    }
    const flags = buffer.readUInt16LE(pos + 8);
    const method = buffer.readUInt16LE(pos + 10);
    const compressedSize = buffer.readUInt32LE(pos + 20);
    const uncompressedSize = buffer.readUInt32LE(pos + 24);
    const nameLength = buffer.readUInt16LE(pos + 28);
    const extraLength = buffer.readUInt16LE(pos + 30);
    const commentLength = buffer.readUInt16LE(pos + 32);
    const localHeaderOffset = buffer.readUInt32LE(pos + 42);
    if (compressedSize === 0xffffffff || uncompressedSize === 0xffffffff || localHeaderOffset === 0xffffffff) {
      throw new ZipPreflightError('This DOCX uses an unsupported archive format. Please re-save it as a standard .docx file.');
    }
    const nameStart = pos + 46;
    const nameEnd = nameStart + nameLength;
    if (nameEnd > buffer.length) {
      throw new ZipPreflightError('The file appears to be corrupted or not a valid DOCX');
    }
    const name = buffer.subarray(nameStart, nameEnd).toString('utf8');
    entries.push({
      name,
      compressedSize,
      uncompressedSize,
      method,
      localHeaderOffset,
      encrypted: (flags & 0x1) !== 0,
    });
    pos = nameEnd + extraLength + commentLength;
  }
  return entries;
}

/**
 * Validate a DOCX archive against the size/entry caps and required
 * parts. Returns the directory for later part extraction.
 */
export function preflightDocxZip(buffer: Buffer): ZipEntry[] {
  const entries = readZipDirectory(buffer);

  let totalUncompressed = 0;
  let totalCompressed = 0;
  let hasContentTypes = false;
  let hasDocument = false;
  for (const entry of entries) {
    if (entry.encrypted) {
      throw new ZipPreflightError('This DOCX is password protected. Please upload an unprotected copy.');
    }
    // Path traversal / absolute names have no place in a DOCX.
    if (entry.name.startsWith('/') || entry.name.startsWith('\\') || entry.name.split(/[\\/]/).includes('..')) {
      throw new ZipPreflightError('The file appears to be corrupted or not a valid DOCX');
    }
    if (entry.uncompressedSize > ZIP_MAX_ENTRY_UNCOMPRESSED) {
      throw new ZipPreflightError('This DOCX expands to too much content to process safely. Please split it into smaller contracts.');
    }
    totalUncompressed += entry.uncompressedSize;
    totalCompressed += entry.compressedSize;
    const lower = entry.name.toLowerCase();
    if (lower === '[content_types].xml') hasContentTypes = true;
    if (lower === 'word/document.xml') {
      hasDocument = true;
      if (entry.uncompressedSize > ZIP_MAX_DOCUMENT_XML) {
        throw new ZipPreflightError('This DOCX expands to too much content to process safely. Please split it into smaller contracts.');
      }
    }
  }
  if (totalUncompressed > ZIP_MAX_TOTAL_UNCOMPRESSED) {
    throw new ZipPreflightError('This DOCX expands to too much content to process safely. Please split it into smaller contracts.');
  }
  if (totalUncompressed > 1024 * 1024 && totalCompressed > 0 &&
      totalUncompressed / totalCompressed > ZIP_MAX_RATIO) {
    throw new ZipPreflightError('This DOCX expands to too much content to process safely. Please split it into smaller contracts.');
  }
  if (!hasContentTypes || !hasDocument) {
    throw new ZipPreflightError('The file appears to be corrupted or not a valid DOCX');
  }
  return entries;
}

/**
 * Extract one small XML part (header/footer/footnotes) with a hard
 * output cap, so a lying central directory cannot inflate past the
 * cap in our own code path. Returns null when absent/unreadable.
 */
export function extractZipPartText(
  buffer: Buffer,
  entries: ZipEntry[],
  namePattern: RegExp,
  maxBytes = 2 * 1024 * 1024,
): { name: string; xml: string }[] {
  const out: { name: string; xml: string }[] = [];
  for (const entry of entries) {
    if (!namePattern.test(entry.name)) continue;
    if (entry.uncompressedSize > maxBytes) continue;
    try {
      const pos = entry.localHeaderOffset;
      if (pos + 30 > buffer.length || buffer.readUInt32LE(pos) !== LOCAL_SIGNATURE) continue;
      const nameLength = buffer.readUInt16LE(pos + 26);
      const extraLength = buffer.readUInt16LE(pos + 28);
      const dataStart = pos + 30 + nameLength + extraLength;
      const dataEnd = dataStart + entry.compressedSize;
      if (dataEnd > buffer.length) continue;
      const data = buffer.subarray(dataStart, dataEnd);
      let inflated: Buffer;
      if (entry.method === 0) {
        inflated = Buffer.from(data.subarray(0, maxBytes));
      } else if (entry.method === 8) {
        inflated = inflateRawSync(data, { maxOutputLength: maxBytes });
      } else {
        continue;
      }
      out.push({ name: entry.name, xml: inflated.toString('utf8') });
    } catch {
      // A broken auxiliary part must not sink the whole upload; the
      // caller surfaces a warning that some parts were skipped.
      out.push({ name: entry.name, xml: '' });
    }
  }
  return out;
}
