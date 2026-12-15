-- 009: Tenancy hardening (containment/P0, 15 Dec 2026)
-- Run AFTER verifying live schema. This migration:
--   1. Deletes owner-less (orphan) documents; children cascade.
--      Orphans were readable by anyone through the NULL loophole and
--      cannot be positively assigned to an owner, so they are wiped.
--   2. Makes documents.user_id NOT NULL with ON DELETE CASCADE
--      (account deletion must not dump contracts into a readable pool).
--   3. Recreates RLS policies with no `OR user_id IS NULL` loophole.

BEGIN;

DELETE FROM public.documents WHERE user_id IS NULL;

ALTER TABLE public.documents
  ALTER COLUMN user_id SET NOT NULL;

-- Replace the user_id FK (007 created it ON DELETE SET NULL) with CASCADE.
DO $$
DECLARE
  fk_name text;
BEGIN
  SELECT conname INTO fk_name
  FROM pg_constraint
  WHERE conrelid = 'public.documents'::regclass
    AND contype = 'f'
    AND pg_get_constraintdef(oid) LIKE '%user_id%';
  IF fk_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.documents DROP CONSTRAINT %I', fk_name);
  END IF;
END $$;

ALTER TABLE public.documents
  ADD CONSTRAINT documents_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

-- documents
DROP POLICY IF EXISTS "Users can view own documents" ON public.documents;
CREATE POLICY "Users can view own documents"
  ON public.documents FOR SELECT
  USING (auth.uid() = user_id);

-- chunks
DROP POLICY IF EXISTS "Users can view own document chunks" ON public.chunks;
CREATE POLICY "Users can view own document chunks"
  ON public.chunks FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.documents
    WHERE documents.id = chunks.document_id
      AND documents.user_id = auth.uid()
  ));

-- analyses
DROP POLICY IF EXISTS "Users can view own document analyses" ON public.analyses;
CREATE POLICY "Users can view own document analyses"
  ON public.analyses FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.documents
    WHERE documents.id = analyses.document_id
      AND documents.user_id = auth.uid()
  ));

DROP POLICY IF EXISTS "Users can insert own document analyses" ON public.analyses;
CREATE POLICY "Users can insert own document analyses"
  ON public.analyses FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.documents
    WHERE documents.id = analyses.document_id
      AND documents.user_id = auth.uid()
  ));

DROP POLICY IF EXISTS "Users can update own document analyses" ON public.analyses;
CREATE POLICY "Users can update own document analyses"
  ON public.analyses FOR UPDATE
  USING (EXISTS (
    SELECT 1 FROM public.documents
    WHERE documents.id = analyses.document_id
      AND documents.user_id = auth.uid()
  ));

-- chat_messages
DROP POLICY IF EXISTS "Users can view own document chat messages" ON public.chat_messages;
CREATE POLICY "Users can view own document chat messages"
  ON public.chat_messages FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.documents
    WHERE documents.id = chat_messages.document_id
      AND documents.user_id = auth.uid()
  ));

DROP POLICY IF EXISTS "Users can insert own document chat messages" ON public.chat_messages;
CREATE POLICY "Users can insert own document chat messages"
  ON public.chat_messages FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.documents
    WHERE documents.id = chat_messages.document_id
      AND documents.user_id = auth.uid()
  ));

COMMIT;

-- NOTE (embedding unification): application code now embeds documents,
-- queries and the knowledge base with ONE model (gemini-embedding-001,
-- 1536-dim, normalized). Existing chunk/KB vectors were produced by
-- other models/dimensions and MUST be re-embedded before Ask is trusted:
--   - chunks: re-upload or backfill from documents.raw_text
--   - knowledge_base: re-seed offline (HTTP reseed endpoint is disabled)
-- Do not mix old and new vectors in the same table.
