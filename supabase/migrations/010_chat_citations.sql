-- 010: Persist citation maps with assistant chat messages.
-- The column was declared in 002 but never written; this idempotent
-- guard covers environments where it is missing, so a refreshed
-- history keeps each answer's own citations instead of falling back
-- to another answer's map. Shape: JSONB array of
-- {citation_number, chunk_id, page_number, clause_title,
--  char_start, char_end}. Ids and labels only, never chunk text.
ALTER TABLE public.chat_messages
  ADD COLUMN IF NOT EXISTS citations JSONB NOT NULL DEFAULT '[]'::jsonb;
