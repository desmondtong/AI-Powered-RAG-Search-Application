-- Rolls back 20261202090000_approved_experience_hybrid_search.sql. Non-destructive: the keyword column is derived from
-- embedding_text, and match_approved_experience_chunks (vector only) is untouched. Switch JD-fit back to the vector
-- helper before running this. Execute manually, never as part of the forward migration sequence.
BEGIN;
SET LOCAL search_path = public, extensions;

DROP FUNCTION IF EXISTS public.read_approved_experience_passages(uuid[], text[]);
DROP FUNCTION IF EXISTS public.match_approved_experience_chunks_hybrid(vector, text[], integer, uuid[], integer);
DROP INDEX IF EXISTS public.document_chunks_fts_idx;
ALTER TABLE public.document_chunks DROP COLUMN IF EXISTS fts;

COMMIT;
