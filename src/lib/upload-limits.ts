/**
 * Single source of truth for upload / ingestion caps.
 *
 * Brutal test 16 Dec 2026: the advertised caps (10MB file, 1.5M
 * extracted chars) were unreachable. Vercel rejects request bodies
 * above ~4.5MB before the route ever runs, and embeddings are still
 * generated synchronously inside the 60s upload function against a
 * ~100 texts/minute provider quota, so a several-hundred-page
 * contract cannot finish indexing in one request.
 *
 * These are therefore HONEST INTERIM caps, sized to what the current
 * synchronous pipeline can actually finish:
 * - 4MB file: safely under the platform body limit incl. multipart
 *   overhead, so the user gets our message, not a platform 413.
 * - 500k extracted chars / 200 pages / 200 chunks: ~150 typical
 *   pages of text, ~90 typical pages at the chunker's density.
 *   200 embedding texts is ~2 quota-minutes; the batch retry budget
 *   usually absorbs one quota window inside the function budget.
 *
 * Raising these to true 500-1000 page support needs resumable
 * background indexing (queue + paid provider tier), not a bigger
 * constant. When that lands, raise the caps here only.
 */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
export const MAX_UPLOAD_LABEL = '4 MB';
/** Multipart overhead allowance when pre-checking Content-Length. */
export const MULTIPART_OVERHEAD_BYTES = 64 * 1024;
export const MAX_EXTRACTED_CHARS = 500_000;
export const MAX_PAGES = 200;
export const MAX_CHUNKS = 200;
/** Below this there is not enough text to analyse (scanned/empty). */
export const MIN_EXTRACTED_CHARS = 200;

export const TOO_LARGE_MESSAGE =
  `This contract is larger than ClauseGuard can process right now ` +
  `(limit: ${MAX_UPLOAD_LABEL} file, about ${MAX_PAGES} pages / ` +
  `${MAX_EXTRACTED_CHARS.toLocaleString('en-US')} characters of text). ` +
  `Please split it into smaller contracts and upload each part separately.`;

export function fileTooLargeMessage(): string {
  return `File too large. Maximum size is ${MAX_UPLOAD_LABEL}. ` +
    `Larger contracts need splitting into smaller files for now.`;
}
