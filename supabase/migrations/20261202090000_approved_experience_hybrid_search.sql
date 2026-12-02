BEGIN;
SET LOCAL search_path = public, extensions;

-- Keyword side of hybrid search: unstemmed tokens of the text that was embedded (headers carry organization,
-- technologies and skills). 'simple' keeps tool names such as "Pulsar" or "dbt" intact.
ALTER TABLE public.document_chunks
  ADD COLUMN fts tsvector
  GENERATED ALWAYS AS (to_tsvector('simple'::regconfig, coalesce(embedding_text, ''))) STORED;

CREATE INDEX document_chunks_fts_idx ON public.document_chunks USING gin (fts);

-- Hybrid approved search: vector top N and keyword top N over the same eligible passages, fused with reciprocal
-- rank fusion 1 / (60 + rank). Each key term is matched as a phrase; terms are joined with OR. No usable terms means
-- vector ranking only. Eligibility, row shape and grants follow match_approved_experience_chunks.
CREATE FUNCTION public.match_approved_experience_chunks_hybrid(
  query_embedding vector(1536),
  key_terms text[] DEFAULT '{}',
  match_count integer DEFAULT 30,
  source_ids uuid[] DEFAULT NULL,
  candidate_depth integer DEFAULT 30
)
RETURNS TABLE (
  id uuid,
  parent_id uuid,
  child_text text,
  embedding_text text,
  metadata jsonb,
  chunk_index integer,
  similarity double precision,
  source_id uuid,
  revision_id uuid,
  approved_content_hash text,
  logical_experience_id text,
  logical_parent_id text,
  logical_chunk_id text,
  parent_source_document_id text,
  parent_source_file_name text,
  parent_source_file_type text,
  parent_text text,
  parent_metadata jsonb,
  parent_created_at timestamptz,
  parent_updated_at timestamptz,
  vector_rank integer,
  keyword_rank integer,
  fused_score double precision
)
LANGUAGE plpgsql STABLE SECURITY INVOKER
SET search_path = public, extensions AS $$
DECLARE
  terms_query tsquery := NULL;
  term text;
  term_query tsquery;
BEGIN
  IF query_embedding IS NULL OR vector_dims(query_embedding) <> 1536
     OR vector_norm(query_embedding) = 0 THEN
    RAISE EXCEPTION 'Expected a nonzero 1536-dimensional query vector';
  END IF;
  IF match_count IS NULL OR match_count NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'match_count must be between 1 and 100';
  END IF;
  IF candidate_depth IS NULL OR candidate_depth NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'candidate_depth must be between 1 and 100';
  END IF;
  IF key_terms IS NOT NULL AND COALESCE(array_length(key_terms, 1), 0) > 10 THEN
    RAISE EXCEPTION 'key_terms must hold at most 10 terms';
  END IF;

  IF source_ids IS NOT NULL AND COALESCE(array_length(source_ids, 1), 0) = 0 THEN
    RETURN;
  END IF;

  IF source_ids IS NOT NULL AND EXISTS (
    WITH selected_sources AS (
      SELECT DISTINCT unnest(source_ids) AS id
    ),
    eligible_sources AS (
      SELECT s.id
      FROM public.experience_sources s
      JOIN public.experience_revisions r
        ON r.id = s.active_revision_id
       AND r.source_id = s.id
      WHERE s.deleted_at IS NULL
        AND r.status = 'indexed'
        AND r.approved_json IS NOT NULL
        AND r.approved_content_hash IS NOT NULL
        AND EXISTS (
          SELECT 1
          FROM public.experience_revision_parents rp
          WHERE rp.revision_id = r.id
        )
    )
    SELECT 1
    FROM selected_sources ss
    LEFT JOIN eligible_sources es ON es.id = ss.id
    WHERE es.id IS NULL
  ) THEN
    RAISE EXCEPTION 'Selected experience source is not eligible for approved search'
      USING ERRCODE = '40001';
  END IF;

  FOREACH term IN ARRAY COALESCE(key_terms, '{}'::text[]) LOOP
    IF term IS NOT NULL AND btrim(term) <> '' THEN
      term_query := phraseto_tsquery('simple'::regconfig, term);
      IF numnode(term_query) > 0 THEN
        terms_query := CASE WHEN terms_query IS NULL THEN term_query ELSE terms_query || term_query END;
      END IF;
    END IF;
  END LOOP;

  RETURN QUERY
  WITH eligible AS (
    SELECT
      c.id AS chunk_id,
      c.embedding <=> query_embedding AS distance,
      c.fts
    FROM public.document_chunks c
    JOIN public.experience_revision_parents rp
      ON rp.parent_id = c.parent_id
    JOIN public.experience_revisions r
      ON r.id = rp.revision_id
    JOIN public.experience_sources s
      ON s.active_revision_id = r.id
     AND s.id = r.source_id
    WHERE s.deleted_at IS NULL
      AND r.status = 'indexed'
      AND r.approved_json IS NOT NULL
      AND r.approved_content_hash IS NOT NULL
      AND (source_ids IS NULL OR s.id = ANY(source_ids))
  ),
  vector_side AS (
    SELECT e.chunk_id, row_number() OVER (ORDER BY e.distance, e.chunk_id)::integer AS rank
    FROM eligible e
    ORDER BY e.distance, e.chunk_id
    LIMIT candidate_depth
  ),
  keyword_side AS (
    SELECT e.chunk_id, row_number() OVER (ORDER BY ts_rank_cd(e.fts, terms_query) DESC, e.chunk_id)::integer AS rank
    FROM eligible e
    WHERE terms_query IS NOT NULL AND e.fts @@ terms_query
    ORDER BY ts_rank_cd(e.fts, terms_query) DESC, e.chunk_id
    LIMIT candidate_depth
  ),
  fused AS (
    SELECT
      COALESCE(v.chunk_id, k.chunk_id) AS chunk_id,
      v.rank AS vector_rank,
      k.rank AS keyword_rank,
      COALESCE(1.0 / (60 + v.rank), 0) + COALESCE(1.0 / (60 + k.rank), 0) AS fused_score
    FROM vector_side v
    FULL JOIN keyword_side k ON k.chunk_id = v.chunk_id
  )
  SELECT
    c.id,
    c.parent_id,
    c.child_text,
    c.embedding_text,
    c.metadata,
    c.chunk_index,
    1 - (c.embedding <=> query_embedding) AS similarity,
    s.id AS source_id,
    r.id AS revision_id,
    r.approved_content_hash,
    rp.logical_experience_id,
    rp.logical_parent_id,
    c.metadata->>'logical_chunk_id' AS logical_chunk_id,
    p.source_document_id AS parent_source_document_id,
    p.source_file_name AS parent_source_file_name,
    p.source_file_type AS parent_source_file_type,
    p.parent_text,
    p.metadata AS parent_metadata,
    p.created_at AS parent_created_at,
    p.updated_at AS parent_updated_at,
    f.vector_rank,
    f.keyword_rank,
    f.fused_score::double precision
  FROM fused f
  JOIN public.document_chunks c ON c.id = f.chunk_id
  JOIN public.parent_documents p ON p.id = c.parent_id
  JOIN public.experience_revision_parents rp ON rp.parent_id = p.id
  JOIN public.experience_revisions r ON r.id = rp.revision_id
  JOIN public.experience_sources s
    ON s.active_revision_id = r.id
   AND s.id = r.source_id
  ORDER BY f.fused_score DESC, f.vector_rank ASC NULLS LAST, c.id
  LIMIT match_count;
END;
$$;

REVOKE ALL ON FUNCTION public.match_approved_experience_chunks_hybrid(
  vector, text[], integer, uuid[], integer
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.match_approved_experience_chunks_hybrid(
  vector, text[], integer, uuid[], integer
) TO service_role;

-- Every active passage of the named experiences, in document order. Each experience is a (revision_id,
-- logical_experience_id) pair; a pair whose revision is no longer the active indexed revision of a nondeleted source
-- returns nothing, so a stale experience is dropped rather than shown.
CREATE FUNCTION public.read_approved_experience_passages(
  revision_ids uuid[],
  logical_experience_ids text[]
)
RETURNS TABLE (
  id uuid,
  parent_id uuid,
  child_text text,
  embedding_text text,
  metadata jsonb,
  chunk_index integer,
  similarity double precision,
  source_id uuid,
  revision_id uuid,
  approved_content_hash text,
  logical_experience_id text,
  logical_parent_id text,
  logical_chunk_id text,
  parent_source_document_id text,
  parent_source_file_name text,
  parent_source_file_type text,
  parent_text text,
  parent_metadata jsonb,
  parent_created_at timestamptz,
  parent_updated_at timestamptz
)
LANGUAGE plpgsql STABLE SECURITY INVOKER
SET search_path = public, extensions AS $$
BEGIN
  IF revision_ids IS NULL OR logical_experience_ids IS NULL
     OR COALESCE(array_length(revision_ids, 1), 0) <> COALESCE(array_length(logical_experience_ids, 1), 0) THEN
    RAISE EXCEPTION 'revision_ids and logical_experience_ids must be arrays of equal length';
  END IF;
  IF COALESCE(array_length(revision_ids, 1), 0) > 100 THEN
    RAISE EXCEPTION 'at most 100 experiences can be read at once';
  END IF;

  RETURN QUERY
  WITH wanted AS (
    SELECT w.revision_id, w.logical_experience_id, w.ordinality AS position
    FROM unnest(revision_ids, logical_experience_ids) WITH ORDINALITY AS w(revision_id, logical_experience_id, ordinality)
  )
  SELECT
    c.id,
    c.parent_id,
    c.child_text,
    c.embedding_text,
    c.metadata,
    c.chunk_index,
    NULL::double precision AS similarity,
    s.id AS source_id,
    r.id AS revision_id,
    r.approved_content_hash,
    rp.logical_experience_id,
    rp.logical_parent_id,
    c.metadata->>'logical_chunk_id' AS logical_chunk_id,
    p.source_document_id AS parent_source_document_id,
    p.source_file_name AS parent_source_file_name,
    p.source_file_type AS parent_source_file_type,
    p.parent_text,
    p.metadata AS parent_metadata,
    p.created_at AS parent_created_at,
    p.updated_at AS parent_updated_at
  FROM wanted w
  JOIN public.experience_revision_parents rp
    ON rp.revision_id = w.revision_id
   AND rp.logical_experience_id = w.logical_experience_id
  JOIN public.experience_revisions r
    ON r.id = rp.revision_id
  JOIN public.experience_sources s
    ON s.active_revision_id = r.id
   AND s.id = r.source_id
  JOIN public.parent_documents p
    ON p.id = rp.parent_id
  JOIN public.document_chunks c
    ON c.parent_id = p.id
  WHERE s.deleted_at IS NULL
    AND r.status = 'indexed'
    AND r.approved_json IS NOT NULL
    AND r.approved_content_hash IS NOT NULL
  ORDER BY w.position, rp.logical_parent_id, c.chunk_index, c.id;
END;
$$;

REVOKE ALL ON FUNCTION public.read_approved_experience_passages(uuid[], text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.read_approved_experience_passages(uuid[], text[]) TO service_role;

COMMIT;
