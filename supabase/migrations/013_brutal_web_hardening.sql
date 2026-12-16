-- 013: Brutal-test Web/security/ingestion hardening (16 Dec 2026)
--
-- 1. documents.content_hash: duplicate identity is the normalized
--    extracted text, unique per user. The old check-then-insert on
--    filename+raw_text was a race and bypassable by renaming.
-- 2. documents.chunk_count / indexed_at / ingestion_warnings:
--    indexing gate. A document killed mid-indexing is visibly
--    incomplete instead of being analysed as a whole contract, and
--    ingestion warnings (scanned pages, skipped parts) persist for
--    the UI instead of living only in chunk metadata.
-- 3. documents.analysis_lock_token / analysis_lock_until: atomic
--    compare-and-swap claim for analysis slices. The old
--    check-then-save lock in analyses.metadata let concurrent
--    slices double-spend and lose each other's groups.
-- 4. rate_limits + check_rate_limit RPC: durable per-user quotas.
--    The in-memory IP limiter resets on cold start and collides
--    behind NAT.
-- 5. status CHECK widened for 'indexing' (upload in flight).
--
-- Application code degrades gracefully before this migration is
-- applied (fallbacks log once); apply it to get the guarantees.

BEGIN;

ALTER TABLE public.documents
  ADD COLUMN IF NOT EXISTS content_hash TEXT,
  ADD COLUMN IF NOT EXISTS chunk_count INTEGER,
  ADD COLUMN IF NOT EXISTS indexed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS ingestion_warnings JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS analysis_lock_token TEXT,
  ADD COLUMN IF NOT EXISTS analysis_lock_until TIMESTAMPTZ;

-- Status: allow 'indexing'. Drop whatever CHECK currently governs
-- status (name varies by how 002 was applied) and recreate.
DO $$
DECLARE
  c_name text;
BEGIN
  SELECT conname INTO c_name
  FROM pg_constraint
  WHERE conrelid = 'public.documents'::regclass
    AND contype = 'c'
    AND pg_get_constraintdef(oid) LIKE '%status%';
  IF c_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.documents DROP CONSTRAINT %I', c_name);
  END IF;
END $$;

ALTER TABLE public.documents
  ADD CONSTRAINT documents_status_check
  CHECK (status IN ('indexing', 'processing', 'analyzed', 'error'));

-- One copy of the same contract per user. Partial: legacy rows
-- without a hash are untouched.
CREATE UNIQUE INDEX IF NOT EXISTS documents_user_content_hash_unique
  ON public.documents (user_id, content_hash)
  WHERE content_hash IS NOT NULL;

-- Durable per-user rate-limit counters (fixed windows).
CREATE TABLE IF NOT EXISTS public.rate_limits (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  bucket TEXT NOT NULL,
  window_start TIMESTAMPTZ NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, bucket, window_start)
);

ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;
-- No policies: only the service role (which bypasses RLS) may use
-- this table, via the RPC below. Authenticated/anon get nothing.
REVOKE ALL ON public.rate_limits FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.check_rate_limit(
  p_user_id UUID,
  p_bucket TEXT,
  p_limit INTEGER,
  p_window_seconds INTEGER
)
RETURNS TABLE (allowed BOOLEAN, retry_after_seconds INTEGER)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_window_start TIMESTAMPTZ;
  v_count INTEGER;
BEGIN
  -- Fixed window aligned to the epoch.
  v_window_start := to_timestamp(
    floor(extract(epoch FROM now()) / p_window_seconds) * p_window_seconds
  );
  INSERT INTO public.rate_limits (user_id, bucket, window_start, count)
  VALUES (p_user_id, p_bucket, v_window_start, 1)
  ON CONFLICT (user_id, bucket, window_start)
  DO UPDATE SET count = public.rate_limits.count + 1
  RETURNING count INTO v_count;

  -- Opportunistic cleanup of this user's expired windows.
  DELETE FROM public.rate_limits
  WHERE user_id = p_user_id
    AND window_start < now() - interval '2 days';

  allowed := v_count <= p_limit;
  retry_after_seconds := GREATEST(
    1,
    ceil(extract(epoch FROM (v_window_start + make_interval(secs => p_window_seconds) - now())))::integer
  );
  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.check_rate_limit(UUID, TEXT, INTEGER, INTEGER)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_rate_limit(UUID, TEXT, INTEGER, INTEGER)
  TO service_role;

COMMIT;
