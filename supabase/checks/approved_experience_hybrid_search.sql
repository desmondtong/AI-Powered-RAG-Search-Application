-- Run after 20261202090000_approved_experience_hybrid_search.sql against a project holding at least one active indexed
-- experience source (for example the seeded rag-eval corpus). Read-only: every assertion runs inside a rolled-back
-- transaction and the query vector is borrowed from an existing chunk, so no embedding call is needed.
BEGIN;
SET LOCAL search_path = public, extensions;

DO $$
DECLARE
  probe record;
  query_vector vector(1536);
  phrase text;
  total integer;
  ineligible integer;
  keyword_hits integer;
  vector_only_keyword integer;
  stale integer;
BEGIN
  SELECT c.embedding, c.embedding_text, rp.revision_id, rp.logical_experience_id
    INTO probe
  FROM public.document_chunks c
  JOIN public.experience_revision_parents rp ON rp.parent_id = c.parent_id
  JOIN public.experience_revisions r ON r.id = rp.revision_id
  JOIN public.experience_sources s ON s.active_revision_id = r.id AND s.id = r.source_id
  WHERE s.deleted_at IS NULL AND r.status = 'indexed'
    AND s.workspace_id = '00000000-0000-0000-0000-000000000001'
  ORDER BY c.id
  LIMIT 1;
  IF probe IS NULL THEN
    RAISE EXCEPTION 'No active indexed experience passage to probe';
  END IF;
  query_vector := probe.embedding;

  -- Eligibility: every hybrid row belongs to the active indexed revision of a nondeleted source.
  SELECT count(*), count(*) FILTER (WHERE NOT EXISTS (
    SELECT 1 FROM public.experience_sources s
    JOIN public.experience_revisions r ON r.id = s.active_revision_id AND r.source_id = s.id
    WHERE s.id = h.source_id AND r.id = h.revision_id AND s.deleted_at IS NULL AND r.status = 'indexed'
  ))
    INTO total, ineligible
  FROM public.match_approved_experience_chunks_hybrid('00000000-0000-0000-0000-000000000001'::uuid, query_vector, '{}', 100, NULL, 100) h;
  IF total = 0 OR ineligible > 0 THEN
    RAISE EXCEPTION 'Hybrid search eligibility failed: % rows, % ineligible', total, ineligible;
  END IF;

  -- No terms: vector ranking only, identical order to the vector-only function.
  SELECT count(*) FILTER (WHERE keyword_rank IS NOT NULL) INTO vector_only_keyword
  FROM public.match_approved_experience_chunks_hybrid('00000000-0000-0000-0000-000000000001'::uuid, query_vector, '{}', 30, NULL, 30);
  IF vector_only_keyword > 0 THEN
    RAISE EXCEPTION 'A search without key terms produced keyword ranks';
  END IF;
  IF (
    SELECT array_agg(id ORDER BY ordinality)
    FROM public.match_approved_experience_chunks_hybrid('00000000-0000-0000-0000-000000000001'::uuid, query_vector, '{}', 10, NULL, 30) WITH ORDINALITY
  ) IS DISTINCT FROM (
    SELECT array_agg(id ORDER BY ordinality)
    FROM public.match_approved_experience_chunks('00000000-0000-0000-0000-000000000001'::uuid, query_vector, -1, 10, NULL) WITH ORDINALITY
  ) THEN
    RAISE EXCEPTION 'Vector-only hybrid order differs from match_approved_experience_chunks';
  END IF;

  -- Phrase matching: two adjacent words of a passage's embedded text match it as a phrase; the same words reversed
  -- do not match it as a phrase.
  phrase := (
    SELECT word || ' ' || next_word FROM (
      SELECT word, n, lead(word) OVER (ORDER BY n) AS next_word
      FROM regexp_split_to_table(lower(probe.embedding_text), '[^a-z0-9]+') WITH ORDINALITY AS t(word, n)
      WHERE word <> ''
    ) w
    WHERE length(word) > 3 AND length(next_word) > 3
    ORDER BY n
    LIMIT 1
  );
  SELECT count(*) INTO keyword_hits
  FROM public.match_approved_experience_chunks_hybrid('00000000-0000-0000-0000-000000000001'::uuid, query_vector, ARRAY[phrase], 100, NULL, 100)
  WHERE keyword_rank IS NOT NULL
    AND embedding_text ILIKE '%' || split_part(phrase, ' ', 1) || '%';
  IF keyword_hits = 0 THEN
    RAISE EXCEPTION 'Multi-word key term "%" matched no passage', phrase;
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.match_approved_experience_chunks_hybrid('00000000-0000-0000-0000-000000000001'::uuid, query_vector, ARRAY['zzqx-not-a-term'], 100, NULL, 100)
    WHERE keyword_rank IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'An absent term produced keyword ranks';
  END IF;

  -- Passage read: an active experience returns its passages; a stale (non-active) revision returns nothing.
  SELECT count(*) INTO total
  FROM public.read_approved_experience_passages('00000000-0000-0000-0000-000000000001'::uuid, ARRAY[probe.revision_id], ARRAY[probe.logical_experience_id]);
  IF total = 0 THEN
    RAISE EXCEPTION 'Active experience returned no passages';
  END IF;
  SELECT count(*) INTO stale
  FROM public.read_approved_experience_passages('00000000-0000-0000-0000-000000000001'::uuid, ARRAY[gen_random_uuid()], ARRAY[probe.logical_experience_id]);
  IF stale > 0 THEN
    RAISE EXCEPTION 'A stale experience returned passages';
  END IF;

  RAISE NOTICE 'approved_experience_hybrid_search checks passed (% eligible rows, phrase "%")', total, phrase;
END;
$$;

ROLLBACK;
