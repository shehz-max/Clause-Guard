-- Best-backend correctness: one analysis row per document.
-- Duplicate rows made "latest analysis" nondeterministic and let
-- concurrent slices write divergent state.
DELETE FROM analyses a USING analyses b
WHERE a.document_id = b.document_id AND a.created_at < b.created_at;
CREATE UNIQUE INDEX IF NOT EXISTS analyses_document_id_unique ON analyses (document_id);
