-- Run after 20261219090000_workspace_isolation.sql. Read-only: everything runs inside one transaction that is rolled
-- back. It seeds two demo workspaces, A and B, holding near-identical indexed evidence (the same file bytes, so the
-- same SHA-256, in each), then proves that:
--   * a visitor session sees only its own workspace's rows in every table, even with no filter in the query;
--   * a visitor cannot name another workspace, act on another workspace's source, or write into it;
--   * every public search and read returns only the named workspace's passages, for visitors and the service role;
--   * delete_workspace removes exactly one workspace, and an expired workspace becomes invisible at once.
-- Run as a privileged role (the SQL editor or the Supabase MCP); the script switches roles itself.
BEGIN;
SET LOCAL search_path = public, extensions;

-- Fixture: two demo workspaces with one indexed source each.
DO $$
DECLARE
  fixture record;
  probe_vector vector(1536);
BEGIN
  SELECT array_agg(0.01 + (i % 7) * 0.001)::vector(1536) INTO probe_vector FROM generate_series(1, 1536) AS i;

  FOR fixture IN
    SELECT * FROM (VALUES
      ('a0000000-0000-4000-8000-00000000000a'::uuid, 'a0000000-0000-4000-8000-0000000000a1'::uuid,
       'a0000000-0000-4000-8000-0000000000a2'::uuid, 'a0000000-0000-4000-8000-0000000000a3'::uuid,
       'a0000000-0000-4000-8000-0000000000a4'::uuid, 'a0000000-0000-4000-8000-0000000000a5'::uuid),
      ('b0000000-0000-4000-8000-00000000000b'::uuid, 'b0000000-0000-4000-8000-0000000000b1'::uuid,
       'b0000000-0000-4000-8000-0000000000b2'::uuid, 'b0000000-0000-4000-8000-0000000000b3'::uuid,
       'b0000000-0000-4000-8000-0000000000b4'::uuid, 'b0000000-0000-4000-8000-0000000000b5'::uuid)
    ) AS f(workspace_id, auth_user_id, source_id, extraction_id, revision_id, parent_id)
  LOOP
    INSERT INTO public.workspaces (id, kind, auth_user_id, expires_at, seeded_at)
    VALUES (fixture.workspace_id, 'demo', fixture.auth_user_id, now() + interval '1 hour', now());

    INSERT INTO public.experience_sources (
      id, workspace_id, original_byte_sha256, original_file_name, original_file_type, original_file_size,
      storage_path, status
    ) VALUES (
      fixture.source_id, fixture.workspace_id, repeat('c', 64), 'isolation.docx',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 1,
      fixture.workspace_id::text || '/isolation/original.bin', 'indexed'
    );
    INSERT INTO public.experience_extractions (id, source_id, text_sha256, parser_version, normalization_version, blocks)
    VALUES (fixture.extraction_id, fixture.source_id, 'isolation', 'v', 'v', '[{"block_id":"b1","text":"t"}]');
    INSERT INTO public.experience_revisions (
      id, source_id, extraction_id, status, draft_json, approved_json, approved_content_hash, approved_at
    ) VALUES (
      fixture.revision_id, fixture.source_id, fixture.extraction_id, 'indexed', '{}', '{}', 'isolation-hash', now()
    );
    INSERT INTO public.parent_documents (id, source_document_id, source_file_name, source_file_type, parent_text)
    VALUES (fixture.parent_id, fixture.source_id::text, 'isolation.docx', 'docx', 'Isolation parent');
    INSERT INTO public.document_chunks (parent_id, child_text, embedding_text, embedding, chunk_index)
    VALUES (fixture.parent_id, 'Ran isolation probes on Kafka', 'isolation probe kafka', probe_vector, 0);
    INSERT INTO public.experience_revision_parents (revision_id, parent_id, logical_experience_id, logical_parent_id, plan_hash)
    VALUES (fixture.revision_id, fixture.parent_id, 'e1', 'p1', 'isolation-plan');
    UPDATE public.experience_sources
    SET latest_extraction_id = fixture.extraction_id,
        latest_approved_revision_id = fixture.revision_id,
        active_revision_id = fixture.revision_id
    WHERE id = fixture.source_id;
  END LOOP;

  -- Children took their parent's workspace through the fill trigger.
  IF EXISTS (
    SELECT 1 FROM public.document_chunks c JOIN public.parent_documents p ON p.id = c.parent_id
    WHERE p.id IN ('a0000000-0000-4000-8000-0000000000a5', 'b0000000-0000-4000-8000-0000000000b5')
      AND c.workspace_id IS DISTINCT FROM p.workspace_id
  ) THEN
    RAISE EXCEPTION 'A chunk did not inherit its parent''s workspace';
  END IF;

  -- A child pointing at a parent in another workspace is rejected.
  BEGIN
    INSERT INTO public.experience_extractions (workspace_id, source_id, text_sha256, parser_version, normalization_version, blocks)
    VALUES ('b0000000-0000-4000-8000-00000000000b', 'a0000000-0000-4000-8000-0000000000a2', 'cross', 'v', 'v',
            '[{"block_id":"b1","text":"t"}]');
    RAISE EXCEPTION 'A cross-workspace child row was accepted';
  EXCEPTION WHEN check_violation OR foreign_key_violation THEN
    NULL;
  END;
END;
$$;

-- Visitor A.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-0000000000a1', true);
SELECT set_config(
  'request.jwt.claims',
  '{"sub":"a0000000-0000-4000-8000-0000000000a1","role":"authenticated","is_anonymous":true}',
  true
);

DO $$
DECLARE
  a constant uuid := 'a0000000-0000-4000-8000-00000000000a';
  b constant uuid := 'b0000000-0000-4000-8000-00000000000b';
  probe_vector vector(1536);
  counted bigint;
  foreign_rows bigint;
BEGIN
  IF public.current_workspace_id() IS DISTINCT FROM a THEN
    RAISE EXCEPTION 'Visitor A does not map to workspace A';
  END IF;

  -- Unfiltered reads see only A, in every table.
  SELECT count(*), count(*) FILTER (WHERE workspace_id <> a) INTO counted, foreign_rows FROM public.experience_sources;
  IF counted <> 1 OR foreign_rows <> 0 THEN RAISE EXCEPTION 'experience_sources leaked: %, %', counted, foreign_rows; END IF;
  SELECT count(*), count(*) FILTER (WHERE workspace_id <> a) INTO counted, foreign_rows FROM public.experience_extractions;
  IF counted <> 1 OR foreign_rows <> 0 THEN RAISE EXCEPTION 'experience_extractions leaked: %, %', counted, foreign_rows; END IF;
  SELECT count(*), count(*) FILTER (WHERE workspace_id <> a) INTO counted, foreign_rows FROM public.experience_revisions;
  IF counted <> 1 OR foreign_rows <> 0 THEN RAISE EXCEPTION 'experience_revisions leaked: %, %', counted, foreign_rows; END IF;
  SELECT count(*), count(*) FILTER (WHERE workspace_id <> a) INTO counted, foreign_rows FROM public.experience_revision_parents;
  IF counted <> 1 OR foreign_rows <> 0 THEN RAISE EXCEPTION 'experience_revision_parents leaked: %, %', counted, foreign_rows; END IF;
  SELECT count(*) INTO counted FROM public.experience_index_staging;
  IF counted <> 0 THEN RAISE EXCEPTION 'experience_index_staging leaked: %', counted; END IF;
  SELECT count(*), count(*) FILTER (WHERE workspace_id <> a) INTO counted, foreign_rows FROM public.parent_documents;
  IF counted <> 1 OR foreign_rows <> 0 THEN RAISE EXCEPTION 'parent_documents leaked: %, %', counted, foreign_rows; END IF;
  SELECT count(*), count(*) FILTER (WHERE workspace_id <> a) INTO counted, foreign_rows FROM public.document_chunks;
  IF counted <> 1 OR foreign_rows <> 0 THEN RAISE EXCEPTION 'document_chunks leaked: %, %', counted, foreign_rows; END IF;

  SELECT embedding INTO probe_vector FROM public.document_chunks LIMIT 1;

  -- Searches and reads in A return only A.
  SELECT count(*), count(*) FILTER (WHERE source_id <> 'a0000000-0000-4000-8000-0000000000a2') INTO counted, foreign_rows
  FROM public.match_approved_experience_chunks_hybrid(a, probe_vector, ARRAY['kafka'], 10, NULL, 10);
  IF counted <> 1 OR foreign_rows <> 0 THEN RAISE EXCEPTION 'Hybrid search leaked: %, %', counted, foreign_rows; END IF;
  SELECT count(*), count(*) FILTER (WHERE source_id <> 'a0000000-0000-4000-8000-0000000000a2') INTO counted, foreign_rows
  FROM public.match_approved_experience_chunks(a, probe_vector, -1, 10, NULL);
  IF counted <> 1 OR foreign_rows <> 0 THEN RAISE EXCEPTION 'Vector search leaked: %, %', counted, foreign_rows; END IF;
  SELECT count(*), count(*) FILTER (WHERE revision_id <> 'a0000000-0000-4000-8000-0000000000a4') INTO counted, foreign_rows
  FROM public.read_approved_experience_passages(
    a,
    ARRAY['b0000000-0000-4000-8000-0000000000b4', 'a0000000-0000-4000-8000-0000000000a4']::uuid[],
    ARRAY['e1', 'e1']
  );
  IF counted <> 1 OR foreign_rows <> 0 THEN RAISE EXCEPTION 'Passage read leaked: %, %', counted, foreign_rows; END IF;

  -- Naming workspace B is refused outright.
  BEGIN
    PERFORM * FROM public.match_approved_experience_chunks_hybrid(b, probe_vector, '{}', 10, NULL, 10);
    RAISE EXCEPTION 'Visitor A searched workspace B';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  -- Selecting B's source inside A is an ineligible selection.
  BEGIN
    PERFORM * FROM public.match_approved_experience_chunks_hybrid(
      a, probe_vector, '{}', 10, ARRAY['b0000000-0000-4000-8000-0000000000b2']::uuid[], 10
    );
    RAISE EXCEPTION 'Visitor A selected a source of workspace B';
  EXCEPTION WHEN serialization_failure THEN
    NULL;
  END;

  -- Acting on B's source inside A reports it as unknown.
  BEGIN
    PERFORM public.delete_experience_source(a, 'b0000000-0000-4000-8000-0000000000b2');
    RAISE EXCEPTION 'Visitor A deleted a source of workspace B';
  EXCEPTION WHEN no_data_found THEN
    NULL;
  END;
  BEGIN
    PERFORM public.update_experience_revision_draft(a, 'b0000000-0000-4000-8000-0000000000b4', 1, '{}');
    RAISE EXCEPTION 'Visitor A edited a revision of workspace B';
  EXCEPTION WHEN no_data_found THEN
    NULL;
  END;

  -- Writing into B is refused by RLS.
  BEGIN
    INSERT INTO public.experience_sources (
      workspace_id, original_byte_sha256, original_file_name, original_file_type, original_file_size, storage_path
    ) VALUES (b, repeat('d', 64), 'x.docx', 'docx', 1, b::text || '/x/original.bin');
    RAISE EXCEPTION 'Visitor A wrote into workspace B';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  -- Updates and deletes without a filter touch only A.
  UPDATE public.experience_sources SET original_file_name = original_file_name;
  GET DIAGNOSTICS counted = ROW_COUNT;
  IF counted <> 1 THEN RAISE EXCEPTION 'An unfiltered update reached % rows', counted; END IF;

  -- Service-role-only functions are closed to visitors.
  BEGIN
    PERFORM public.delete_workspace(b);
    RAISE EXCEPTION 'A visitor called delete_workspace';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
END;
$$;

RESET ROLE;
SELECT set_config('request.jwt.claim.sub', '', true);
SELECT set_config('request.jwt.claims', '', true);

-- Service role: the explicit workspace id is the lock.
SET LOCAL ROLE service_role;
DO $$
DECLARE
  a constant uuid := 'a0000000-0000-4000-8000-00000000000a';
  b constant uuid := 'b0000000-0000-4000-8000-00000000000b';
  owner_workspace constant uuid := '00000000-0000-0000-0000-000000000001';
  probe_vector vector(1536);
  counted bigint;
  foreign_rows bigint;
BEGIN
  SELECT embedding INTO probe_vector FROM public.document_chunks WHERE parent_id = 'a0000000-0000-4000-8000-0000000000a5';

  SELECT count(*), count(*) FILTER (WHERE source_id <> 'b0000000-0000-4000-8000-0000000000b2') INTO counted, foreign_rows
  FROM public.match_approved_experience_chunks_hybrid(b, probe_vector, ARRAY['kafka'], 100, NULL, 100);
  IF counted <> 1 OR foreign_rows <> 0 THEN RAISE EXCEPTION 'Service-role search of B leaked: %, %', counted, foreign_rows; END IF;

  SELECT count(*) INTO counted
  FROM public.match_approved_experience_chunks_hybrid(owner_workspace, probe_vector, ARRAY['kafka'], 100, NULL, 100)
  WHERE source_id IN ('a0000000-0000-4000-8000-0000000000a2', 'b0000000-0000-4000-8000-0000000000b2');
  IF counted <> 0 THEN RAISE EXCEPTION 'Owner search returned demo passages'; END IF;

  BEGIN
    PERFORM public.delete_experience_source(owner_workspace, 'a0000000-0000-4000-8000-0000000000a2');
    RAISE EXCEPTION 'The owner workspace deleted a demo source';
  EXCEPTION WHEN no_data_found THEN
    NULL;
  END;

  -- The owner and template workspaces cannot be deleted.
  BEGIN
    PERFORM public.delete_workspace(owner_workspace);
    RAISE EXCEPTION 'The owner workspace was deleted';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  -- Deleting A removes A and nothing else.
  PERFORM public.delete_workspace(a);
  IF EXISTS (SELECT 1 FROM public.experience_sources WHERE workspace_id = a)
     OR EXISTS (SELECT 1 FROM public.document_chunks WHERE workspace_id = a)
     OR EXISTS (SELECT 1 FROM public.parent_documents WHERE workspace_id = a)
     OR EXISTS (SELECT 1 FROM public.experience_revisions WHERE workspace_id = a)
     OR EXISTS (SELECT 1 FROM public.workspaces WHERE id = a) THEN
    RAISE EXCEPTION 'delete_workspace left rows of A';
  END IF;
  SELECT count(*) INTO counted FROM public.document_chunks WHERE workspace_id = b;
  IF counted <> 1 THEN RAISE EXCEPTION 'delete_workspace touched B'; END IF;
END;
$$;

RESET ROLE;

-- An expired workspace is invisible at once, before any cleanup.
UPDATE public.workspaces SET expires_at = now() - interval '1 second'
WHERE id = 'b0000000-0000-4000-8000-00000000000b';

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'b0000000-0000-4000-8000-0000000000b1', true);
SELECT set_config(
  'request.jwt.claims',
  '{"sub":"b0000000-0000-4000-8000-0000000000b1","role":"authenticated","is_anonymous":true}',
  true
);
DO $$
BEGIN
  IF public.current_workspace_id() IS NOT NULL THEN
    RAISE EXCEPTION 'An expired workspace still resolves';
  END IF;
  IF EXISTS (SELECT 1 FROM public.experience_sources) OR EXISTS (SELECT 1 FROM public.document_chunks) THEN
    RAISE EXCEPTION 'An expired workspace''s rows are still visible';
  END IF;
  IF (public.ensure_demo_workspace() ->> 'status') <> 'expired' THEN
    RAISE EXCEPTION 'ensure_demo_workspace did not report the expired workspace';
  END IF;
END;
$$;

RESET ROLE;
SELECT 'workspace isolation checks passed' AS result;
ROLLBACK;
