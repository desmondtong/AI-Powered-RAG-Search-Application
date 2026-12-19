-- Rolls back 20261219090000_workspace_isolation.sql (add-public-demo-workspaces). Execute manually, never as part of
-- the forward migration sequence, and only after the owner service runs code from before the change.
--
-- Destructive for demo, template and evaluation data: every row outside the owner workspace is deleted. Before
-- running it, remove those workspaces' stored files through the Storage API (their objects sit under
-- `<workspace_id>/` in the experience-sources bucket), stop the demo service and the cleanup job, and delete the
-- anonymous auth users. Owner rows and files are kept; owner files uploaded after the change keep their
-- `00000000-0000-0000-0000-000000000001/` prefix, which the restored code reads from storage_path unchanged.
BEGIN;
SET LOCAL search_path = public, extensions;

-- 1. Demo, template and evaluation rows, children first (the same order as delete_workspace).
DO $$
DECLARE
  owner_id constant uuid := '00000000-0000-0000-0000-000000000001';
BEGIN
  DELETE FROM public.experience_revision_parents WHERE workspace_id <> owner_id;
  DELETE FROM public.experience_index_staging WHERE workspace_id <> owner_id;
  DELETE FROM public.document_chunks WHERE workspace_id <> owner_id;
  DELETE FROM public.parent_documents WHERE workspace_id <> owner_id;
  UPDATE public.experience_sources
  SET latest_extraction_id = NULL,
      latest_draft_revision_id = NULL,
      latest_approved_revision_id = NULL,
      active_revision_id = NULL
  WHERE workspace_id <> owner_id;
  DELETE FROM public.experience_revisions WHERE workspace_id <> owner_id;
  DELETE FROM public.experience_extractions WHERE workspace_id <> owner_id;
  DELETE FROM public.experience_sources WHERE workspace_id <> owner_id;
END;
$$;

-- 2. Workspace-taking wrappers and the demo and lifecycle functions.
DROP FUNCTION public.reserve_experience_source(uuid, text, text, text, bigint, text, text);
DROP FUNCTION public.reconcile_experience_source_storage(uuid, uuid, text, text, text);
DROP FUNCTION public.acquire_experience_source_execution(uuid, uuid, text, integer);
DROP FUNCTION public.complete_experience_source_execution(uuid, uuid, uuid, text, text, uuid, uuid, jsonb);
DROP FUNCTION public.update_experience_revision_draft(uuid, uuid, integer, jsonb);
DROP FUNCTION public.approve_experience_revision(uuid, uuid, uuid, integer, jsonb, text);
DROP FUNCTION public.create_experience_draft_from_approved(uuid, uuid, uuid, uuid, jsonb, integer);
DROP FUNCTION public.stage_experience_embeddings(uuid, uuid, uuid, uuid, jsonb);
DROP FUNCTION public.publish_experience_revision(uuid, uuid, uuid, text, text, integer, integer, text, text, text, integer, uuid);
DROP FUNCTION public.delete_experience_source(uuid, uuid);
DROP FUNCTION public.match_approved_experience_chunks(uuid, vector, double precision, integer, uuid[]);
DROP FUNCTION public.match_approved_experience_chunks_hybrid(uuid, vector, text[], integer, uuid[], integer);
DROP FUNCTION public.read_approved_experience_passages(uuid, uuid[], text[]);
DROP FUNCTION private.workspace_search_sources(uuid, uuid[]);
DROP FUNCTION public.ensure_demo_workspace();
DROP FUNCTION public.mark_demo_workspace_seeded();
DROP FUNCTION public.read_demo_template();
DROP FUNCTION public.read_demo_template_embeddings();
DROP FUNCTION public.consume_demo_quota(text, integer, integer);
DROP FUNCTION public.create_eval_workspace();
DROP FUNCTION public.list_expired_workspaces();
DROP FUNCTION public.list_workspace_storage_objects(uuid);
DROP FUNCTION public.delete_workspace(uuid);
DROP TABLE private.demo_usage;
DROP TABLE private.demo_daily_usage;

-- 3. The unchanged implementations go back to public with their original grants (service role only).
ALTER FUNCTION private.reconcile_experience_source_storage(uuid, text, text, text) SET SCHEMA public;
ALTER FUNCTION private.acquire_experience_source_execution(uuid, text, integer) SET SCHEMA public;
ALTER FUNCTION private.complete_experience_source_execution(uuid, uuid, text, text, uuid, uuid, jsonb) SET SCHEMA public;
ALTER FUNCTION private.update_experience_revision_draft(uuid, integer, jsonb) SET SCHEMA public;
ALTER FUNCTION private.approve_experience_revision(uuid, uuid, integer, jsonb, text) SET SCHEMA public;
ALTER FUNCTION private.create_experience_draft_from_approved(uuid, uuid, uuid, jsonb, integer) SET SCHEMA public;
ALTER FUNCTION private.stage_experience_embeddings(uuid, uuid, uuid, jsonb) SET SCHEMA public;
ALTER FUNCTION private.publish_experience_revision(
  uuid, uuid, text, text, integer, integer, text, text, text, integer, uuid
) SET SCHEMA public;
ALTER FUNCTION private.delete_experience_source(uuid) SET SCHEMA public;
ALTER FUNCTION private.match_approved_experience_chunks(vector, double precision, integer, uuid[]) SET SCHEMA public;
ALTER FUNCTION private.match_approved_experience_chunks_hybrid(vector, text[], integer, uuid[], integer) SET SCHEMA public;
ALTER FUNCTION private.read_approved_experience_passages(uuid[], text[]) SET SCHEMA public;

REVOKE ALL ON FUNCTION
  public.reconcile_experience_source_storage(uuid, text, text, text),
  public.acquire_experience_source_execution(uuid, text, integer),
  public.complete_experience_source_execution(uuid, uuid, text, text, uuid, uuid, jsonb),
  public.update_experience_revision_draft(uuid, integer, jsonb),
  public.approve_experience_revision(uuid, uuid, integer, jsonb, text),
  public.create_experience_draft_from_approved(uuid, uuid, uuid, jsonb, integer),
  public.stage_experience_embeddings(uuid, uuid, uuid, jsonb),
  public.publish_experience_revision(uuid, uuid, text, text, integer, integer, text, text, text, integer, uuid),
  public.delete_experience_source(uuid),
  public.match_approved_experience_chunks(vector, double precision, integer, uuid[]),
  public.match_approved_experience_chunks_hybrid(vector, text[], integer, uuid[], integer),
  public.read_approved_experience_passages(uuid[], text[])
FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.insert_project_evidence(jsonb, jsonb) FROM authenticated;
REVOKE EXECUTE ON FUNCTION
  public.set_evidence_updated_at(),
  public.validate_experience_revision_source(),
  public.prevent_experience_extraction_mutation(),
  public.prevent_approved_experience_revision_mutation(),
  public.validate_experience_revision_parent_source(),
  public.validate_experience_source_pointers()
FROM authenticated;

-- 4. Storage and table policies, table grants, triggers and demo limits.
DROP POLICY experience_sources_own_workspace_select ON storage.objects;
DROP POLICY experience_sources_own_workspace_insert ON storage.objects;
DROP POLICY experience_sources_own_workspace_update ON storage.objects;
DROP POLICY experience_sources_own_workspace_delete ON storage.objects;

DROP POLICY experience_sources_own_workspace ON public.experience_sources;
DROP POLICY experience_extractions_own_workspace ON public.experience_extractions;
DROP POLICY experience_revisions_own_workspace ON public.experience_revisions;
DROP POLICY experience_revision_parents_own_workspace ON public.experience_revision_parents;
DROP POLICY experience_index_staging_own_workspace ON public.experience_index_staging;
DROP POLICY parent_documents_own_workspace ON public.parent_documents;
DROP POLICY document_chunks_own_workspace ON public.document_chunks;

REVOKE ALL ON
  public.experience_sources,
  public.experience_extractions,
  public.experience_revisions,
  public.experience_revision_parents,
  public.experience_index_staging,
  public.parent_documents,
  public.document_chunks
FROM authenticated;

DROP TRIGGER b_enforce_demo_source_limit ON public.experience_sources;
DROP TRIGGER a_fill_workspace_id ON public.experience_extractions;
DROP TRIGGER a_fill_workspace_id ON public.experience_revisions;
DROP TRIGGER a_fill_workspace_id ON public.experience_revision_parents;
DROP TRIGGER a_fill_workspace_id ON public.experience_index_staging;
DROP TRIGGER a_fill_workspace_id ON public.parent_documents;
DROP TRIGGER a_fill_workspace_id ON public.document_chunks;
DROP TRIGGER a_prevent_workspace_change ON public.experience_sources;
DROP TRIGGER a_prevent_workspace_change ON public.experience_extractions;
DROP TRIGGER a_prevent_workspace_change ON public.experience_revisions;
DROP TRIGGER a_prevent_workspace_change ON public.experience_revision_parents;
DROP TRIGGER a_prevent_workspace_change ON public.experience_index_staging;
DROP TRIGGER a_prevent_workspace_change ON public.parent_documents;
DROP TRIGGER a_prevent_workspace_change ON public.document_chunks;

-- 5. Columns (their composite keys, foreign keys and indexes go with them) and the per-workspace duplicate index.
DROP INDEX public.experience_sources_live_byte_sha256_key;
ALTER TABLE public.experience_extractions DROP CONSTRAINT experience_extractions_source_workspace_fk;
ALTER TABLE public.experience_revisions DROP CONSTRAINT experience_revisions_source_workspace_fk;
ALTER TABLE public.experience_revisions DROP CONSTRAINT experience_revisions_extraction_workspace_fk;
ALTER TABLE public.experience_revision_parents DROP CONSTRAINT experience_revision_parents_revision_workspace_fk;
ALTER TABLE public.experience_revision_parents DROP CONSTRAINT experience_revision_parents_parent_workspace_fk;
ALTER TABLE public.experience_index_staging DROP CONSTRAINT experience_index_staging_revision_workspace_fk;
ALTER TABLE public.document_chunks DROP CONSTRAINT document_chunks_parent_workspace_fk;
ALTER TABLE public.experience_sources DROP COLUMN workspace_id;
ALTER TABLE public.experience_extractions DROP COLUMN workspace_id;
ALTER TABLE public.experience_revisions DROP COLUMN workspace_id;
ALTER TABLE public.experience_revision_parents DROP COLUMN workspace_id;
ALTER TABLE public.experience_index_staging DROP COLUMN workspace_id;
ALTER TABLE public.parent_documents DROP COLUMN workspace_id;
ALTER TABLE public.document_chunks DROP COLUMN workspace_id;
CREATE UNIQUE INDEX experience_sources_live_byte_sha256_key
  ON public.experience_sources (original_byte_sha256)
  WHERE deleted_at IS NULL;

DROP TABLE public.workspaces;
DROP FUNCTION public.current_workspace_id();
DROP FUNCTION private.assert_workspace_access(uuid);
DROP FUNCTION private.assert_workspace_source(uuid, uuid);
DROP FUNCTION private.assert_workspace_revision(uuid, uuid);
DROP FUNCTION private.fill_workspace_id();
DROP FUNCTION private.prevent_workspace_change();
DROP FUNCTION private.enforce_demo_source_limit();
DROP FUNCTION private.workspace_storage_object_count(uuid);
DROP FUNCTION private.workspace_kind(uuid);
DROP FUNCTION private.demo_limit(text);
DROP SCHEMA private;

-- 6. Source reservation as it was before the change (20261029034319_experience_source_storage.sql).
CREATE OR REPLACE FUNCTION public.reserve_experience_source(
  p_original_byte_sha256 text,
  p_original_file_name text,
  p_original_file_type text,
  p_original_file_size bigint,
  p_storage_bucket text DEFAULT 'experience-sources',
  p_storage_path text DEFAULT NULL
)
RETURNS public.experience_sources
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_catalog AS $$
DECLARE
  source_row public.experience_sources%ROWTYPE;
  normalized_hash text := COALESCE(lower(btrim(p_original_byte_sha256)), '');
  normalized_file_name text := COALESCE(btrim(p_original_file_name), '');
  normalized_file_type text := COALESCE(btrim(p_original_file_type), '');
  normalized_bucket text := COALESCE(NULLIF(btrim(p_storage_bucket), ''), 'experience-sources');
  normalized_path text := NULLIF(btrim(p_storage_path), '');
BEGIN
  IF normalized_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Original byte SHA-256 must be 64 lowercase hex characters';
  END IF;
  IF normalized_file_name = '' THEN
    RAISE EXCEPTION 'Original file name is required';
  END IF;
  IF normalized_file_type = '' THEN
    RAISE EXCEPTION 'Original file type is required';
  END IF;
  IF p_original_file_size IS NULL OR p_original_file_size <= 0 THEN
    RAISE EXCEPTION 'Original file size must be positive';
  END IF;
  IF normalized_bucket <> 'experience-sources' THEN
    RAISE EXCEPTION 'Experience sources must use the private experience-sources bucket';
  END IF;

  normalized_path := COALESCE(
    normalized_path,
    'sources/sha256/' || substr(normalized_hash, 1, 2) || '/' || normalized_hash || '/original.bin'
  );
  IF normalized_path LIKE '/%' OR normalized_path LIKE '%..%' OR normalized_path = '' THEN
    RAISE EXCEPTION 'Experience source storage path is invalid';
  END IF;

  SELECT *
    INTO source_row
  FROM public.experience_sources
  WHERE original_byte_sha256 = normalized_hash
    AND deleted_at IS NULL
  FOR UPDATE;

  IF FOUND THEN
    RETURN source_row;
  END IF;

  BEGIN
    INSERT INTO public.experience_sources (
      original_byte_sha256,
      original_file_name,
      original_file_type,
      original_file_size,
      storage_bucket,
      storage_path
    ) VALUES (
      normalized_hash,
      normalized_file_name,
      normalized_file_type,
      p_original_file_size,
      normalized_bucket,
      normalized_path
    )
    RETURNING * INTO source_row;

    RETURN source_row;
  EXCEPTION WHEN unique_violation THEN
    SELECT *
      INTO source_row
    FROM public.experience_sources
    WHERE original_byte_sha256 = normalized_hash
      AND deleted_at IS NULL
    FOR UPDATE;

    IF FOUND THEN
      RETURN source_row;
    END IF;

    RAISE;
  END;
END;
$$;

REVOKE ALL ON FUNCTION public.reserve_experience_source(text, text, text, bigint, text, text)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_experience_source(text, text, text, bigint, text, text)
TO service_role;

COMMIT;
