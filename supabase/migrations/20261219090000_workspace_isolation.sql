-- Workspace isolation (add-public-demo-workspaces).
--
-- Every experience and evidence row belongs to exactly one workspace: the owner's, the template that seeds demo
-- workspaces, one per anonymous demo visitor, or one per evaluation run. Two locks keep workspaces apart:
--   1. Every public experience function takes p_workspace_id and checks that the source, revision or search it names
--      belongs to that workspace before delegating to the unchanged implementation, now in schema private.
--   2. For visitor sessions (role authenticated), RLS admits only rows of the caller's own unexpired workspace, so a
--      query that forgets the filter still cannot read or change another workspace.
-- The service role (owner service, evaluations, cleanup) bypasses RLS; for it the explicit workspace id is the lock.
BEGIN;
SET LOCAL search_path = public, extensions;

-- ---------------------------------------------------------------------------------------------------------------
-- Schema for implementations and helpers that PostgREST must not expose.
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

-- ---------------------------------------------------------------------------------------------------------------
-- Workspaces.
CREATE TABLE public.workspaces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('owner', 'template', 'demo', 'eval')),
  auth_user_id uuid UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  seeded_at timestamptz,
  CHECK ((kind IN ('owner', 'template')) = (expires_at IS NULL)),
  CHECK ((kind = 'demo') = (auth_user_id IS NOT NULL))
);

CREATE UNIQUE INDEX workspaces_single_owner_and_template_key
  ON public.workspaces (kind)
  WHERE kind IN ('owner', 'template');
CREATE INDEX workspaces_expires_at_idx
  ON public.workspaces (expires_at)
  WHERE expires_at IS NOT NULL;

INSERT INTO public.workspaces (id, kind) VALUES
  ('00000000-0000-0000-0000-000000000001', 'owner'),
  ('00000000-0000-0000-0000-000000000002', 'template');

ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.workspaces FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.workspaces TO service_role;

-- ---------------------------------------------------------------------------------------------------------------
-- workspace_id on every experience and evidence table. Adding the column with a constant default backfills existing
-- rows to the owner without a table rewrite and without firing row triggers; the default is then dropped so that
-- nothing written later can silently land in the owner workspace.
ALTER TABLE public.experience_sources
  ADD COLUMN workspace_id uuid NOT NULL DEFAULT '00000000-0000-0000-0000-000000000001' REFERENCES public.workspaces(id);
ALTER TABLE public.experience_extractions
  ADD COLUMN workspace_id uuid NOT NULL DEFAULT '00000000-0000-0000-0000-000000000001' REFERENCES public.workspaces(id);
ALTER TABLE public.experience_revisions
  ADD COLUMN workspace_id uuid NOT NULL DEFAULT '00000000-0000-0000-0000-000000000001' REFERENCES public.workspaces(id);
ALTER TABLE public.experience_revision_parents
  ADD COLUMN workspace_id uuid NOT NULL DEFAULT '00000000-0000-0000-0000-000000000001' REFERENCES public.workspaces(id);
ALTER TABLE public.experience_index_staging
  ADD COLUMN workspace_id uuid NOT NULL DEFAULT '00000000-0000-0000-0000-000000000001' REFERENCES public.workspaces(id);
ALTER TABLE public.parent_documents
  ADD COLUMN workspace_id uuid NOT NULL DEFAULT '00000000-0000-0000-0000-000000000001' REFERENCES public.workspaces(id);
ALTER TABLE public.document_chunks
  ADD COLUMN workspace_id uuid NOT NULL DEFAULT '00000000-0000-0000-0000-000000000001' REFERENCES public.workspaces(id);

ALTER TABLE public.experience_sources ALTER COLUMN workspace_id DROP DEFAULT;
ALTER TABLE public.experience_extractions ALTER COLUMN workspace_id DROP DEFAULT;
ALTER TABLE public.experience_revisions ALTER COLUMN workspace_id DROP DEFAULT;
ALTER TABLE public.experience_revision_parents ALTER COLUMN workspace_id DROP DEFAULT;
ALTER TABLE public.experience_index_staging ALTER COLUMN workspace_id DROP DEFAULT;
ALTER TABLE public.parent_documents ALTER COLUMN workspace_id DROP DEFAULT;
ALTER TABLE public.document_chunks ALTER COLUMN workspace_id DROP DEFAULT;

CREATE INDEX experience_sources_workspace_id_idx ON public.experience_sources (workspace_id);
CREATE INDEX experience_extractions_workspace_id_idx ON public.experience_extractions (workspace_id);
CREATE INDEX experience_revisions_workspace_id_idx ON public.experience_revisions (workspace_id);
CREATE INDEX experience_revision_parents_workspace_id_idx ON public.experience_revision_parents (workspace_id);
CREATE INDEX experience_index_staging_workspace_id_idx ON public.experience_index_staging (workspace_id);
CREATE INDEX parent_documents_workspace_id_idx ON public.parent_documents (workspace_id);
CREATE INDEX document_chunks_workspace_id_idx ON public.document_chunks (workspace_id);

-- A child row always lives in its parent's workspace: composite keys make the database reject anything else.
ALTER TABLE public.experience_sources ADD CONSTRAINT experience_sources_id_workspace_key UNIQUE (id, workspace_id);
ALTER TABLE public.experience_extractions ADD CONSTRAINT experience_extractions_id_workspace_key UNIQUE (id, workspace_id);
ALTER TABLE public.experience_revisions ADD CONSTRAINT experience_revisions_id_workspace_key UNIQUE (id, workspace_id);
ALTER TABLE public.parent_documents ADD CONSTRAINT parent_documents_id_workspace_key UNIQUE (id, workspace_id);

ALTER TABLE public.experience_extractions
  ADD CONSTRAINT experience_extractions_source_workspace_fk
    FOREIGN KEY (source_id, workspace_id) REFERENCES public.experience_sources(id, workspace_id) ON DELETE CASCADE;
ALTER TABLE public.experience_revisions
  ADD CONSTRAINT experience_revisions_source_workspace_fk
    FOREIGN KEY (source_id, workspace_id) REFERENCES public.experience_sources(id, workspace_id) ON DELETE CASCADE,
  ADD CONSTRAINT experience_revisions_extraction_workspace_fk
    FOREIGN KEY (extraction_id, workspace_id) REFERENCES public.experience_extractions(id, workspace_id);
ALTER TABLE public.experience_revision_parents
  ADD CONSTRAINT experience_revision_parents_revision_workspace_fk
    FOREIGN KEY (revision_id, workspace_id) REFERENCES public.experience_revisions(id, workspace_id) ON DELETE CASCADE,
  ADD CONSTRAINT experience_revision_parents_parent_workspace_fk
    FOREIGN KEY (parent_id, workspace_id) REFERENCES public.parent_documents(id, workspace_id) ON DELETE CASCADE;
ALTER TABLE public.experience_index_staging
  ADD CONSTRAINT experience_index_staging_revision_workspace_fk
    FOREIGN KEY (revision_id, workspace_id) REFERENCES public.experience_revisions(id, workspace_id) ON DELETE CASCADE;
ALTER TABLE public.document_chunks
  ADD CONSTRAINT document_chunks_parent_workspace_fk
    FOREIGN KEY (parent_id, workspace_id) REFERENCES public.parent_documents(id, workspace_id) ON DELETE CASCADE;

-- The same file in two workspaces is two sources. Storage paths stay unique across the bucket.
DROP INDEX public.experience_sources_live_byte_sha256_key;
CREATE UNIQUE INDEX experience_sources_live_byte_sha256_key
  ON public.experience_sources (workspace_id, original_byte_sha256)
  WHERE deleted_at IS NULL;

-- ---------------------------------------------------------------------------------------------------------------
-- Rows written without a workspace take their parent's, so the unchanged implementations need no edits. A row whose
-- parent cannot be seen (another workspace, under RLS) gets none and is rejected.
CREATE FUNCTION private.fill_workspace_id()
RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER
SET search_path = public, pg_catalog AS $$
DECLARE
  derived uuid;
BEGIN
  IF TG_TABLE_NAME IN ('experience_extractions', 'experience_revisions') THEN
    SELECT s.workspace_id INTO derived FROM public.experience_sources s WHERE s.id = NEW.source_id;
  ELSIF TG_TABLE_NAME IN ('experience_revision_parents', 'experience_index_staging') THEN
    SELECT r.workspace_id INTO derived FROM public.experience_revisions r WHERE r.id = NEW.revision_id;
  ELSIF TG_TABLE_NAME = 'document_chunks' THEN
    SELECT p.workspace_id INTO derived FROM public.parent_documents p WHERE p.id = NEW.parent_id;
  ELSIF TG_TABLE_NAME = 'parent_documents' THEN
    IF NEW.source_document_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
      SELECT s.workspace_id INTO derived FROM public.experience_sources s WHERE s.id = NEW.source_document_id::uuid;
    END IF;
  END IF;

  IF NEW.workspace_id IS NULL THEN
    NEW.workspace_id := derived;
  ELSIF derived IS NOT NULL AND derived IS DISTINCT FROM NEW.workspace_id THEN
    RAISE EXCEPTION 'A % row must belong to its parent''s workspace', TG_TABLE_NAME USING ERRCODE = '23514';
  END IF;

  IF NEW.workspace_id IS NULL THEN
    RAISE EXCEPTION 'The workspace of a new % row could not be determined', TG_TABLE_NAME USING ERRCODE = '23502';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER a_fill_workspace_id BEFORE INSERT ON public.experience_extractions
  FOR EACH ROW EXECUTE FUNCTION private.fill_workspace_id();
CREATE TRIGGER a_fill_workspace_id BEFORE INSERT ON public.experience_revisions
  FOR EACH ROW EXECUTE FUNCTION private.fill_workspace_id();
CREATE TRIGGER a_fill_workspace_id BEFORE INSERT ON public.experience_revision_parents
  FOR EACH ROW EXECUTE FUNCTION private.fill_workspace_id();
CREATE TRIGGER a_fill_workspace_id BEFORE INSERT ON public.experience_index_staging
  FOR EACH ROW EXECUTE FUNCTION private.fill_workspace_id();
CREATE TRIGGER a_fill_workspace_id BEFORE INSERT ON public.parent_documents
  FOR EACH ROW EXECUTE FUNCTION private.fill_workspace_id();
CREATE TRIGGER a_fill_workspace_id BEFORE INSERT ON public.document_chunks
  FOR EACH ROW EXECUTE FUNCTION private.fill_workspace_id();

-- A row never moves to another workspace.
CREATE FUNCTION private.prevent_workspace_change()
RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER
SET search_path = public, pg_catalog AS $$
BEGIN
  IF NEW.workspace_id IS DISTINCT FROM OLD.workspace_id THEN
    RAISE EXCEPTION 'A row cannot move to another workspace' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER a_prevent_workspace_change BEFORE UPDATE OF workspace_id ON public.experience_sources
  FOR EACH ROW EXECUTE FUNCTION private.prevent_workspace_change();
CREATE TRIGGER a_prevent_workspace_change BEFORE UPDATE OF workspace_id ON public.experience_extractions
  FOR EACH ROW EXECUTE FUNCTION private.prevent_workspace_change();
CREATE TRIGGER a_prevent_workspace_change BEFORE UPDATE OF workspace_id ON public.experience_revisions
  FOR EACH ROW EXECUTE FUNCTION private.prevent_workspace_change();
CREATE TRIGGER a_prevent_workspace_change BEFORE UPDATE OF workspace_id ON public.experience_revision_parents
  FOR EACH ROW EXECUTE FUNCTION private.prevent_workspace_change();
CREATE TRIGGER a_prevent_workspace_change BEFORE UPDATE OF workspace_id ON public.experience_index_staging
  FOR EACH ROW EXECUTE FUNCTION private.prevent_workspace_change();
CREATE TRIGGER a_prevent_workspace_change BEFORE UPDATE OF workspace_id ON public.parent_documents
  FOR EACH ROW EXECUTE FUNCTION private.prevent_workspace_change();
CREATE TRIGGER a_prevent_workspace_change BEFORE UPDATE OF workspace_id ON public.document_chunks
  FOR EACH ROW EXECUTE FUNCTION private.prevent_workspace_change();

-- ---------------------------------------------------------------------------------------------------------------
-- Identity of the caller's workspace. Visitors map to their own demo workspace while it is unexpired; every other
-- caller (anon, service role) has none.
CREATE FUNCTION public.current_workspace_id()
RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_catalog AS $$
  SELECT w.id
  FROM public.workspaces w
  WHERE w.auth_user_id = auth.uid()
    AND w.kind = 'demo'
    AND w.expires_at > now();
$$;

REVOKE ALL ON FUNCTION public.current_workspace_id() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_workspace_id() TO authenticated, service_role;

-- A visitor may act only in their own workspace; the service role (and direct database access) names any workspace
-- explicitly.
CREATE FUNCTION private.assert_workspace_access(p_workspace_id uuid)
RETURNS void
LANGUAGE plpgsql STABLE SECURITY INVOKER
SET search_path = public, pg_catalog AS $$
BEGIN
  IF p_workspace_id IS NULL THEN
    RAISE EXCEPTION 'A workspace is required' USING ERRCODE = '22004';
  END IF;
  IF current_user IN ('anon', 'authenticated') AND p_workspace_id IS DISTINCT FROM public.current_workspace_id() THEN
    RAISE EXCEPTION 'Workspace access denied' USING ERRCODE = '42501';
  END IF;
END;
$$;

-- A source in another workspace is reported exactly like an unknown source.
CREATE FUNCTION private.assert_workspace_source(p_workspace_id uuid, p_source_id uuid)
RETURNS void
LANGUAGE plpgsql STABLE SECURITY INVOKER
SET search_path = public, pg_catalog AS $$
BEGIN
  PERFORM private.assert_workspace_access(p_workspace_id);
  IF NOT EXISTS (
    SELECT 1 FROM public.experience_sources s WHERE s.id = p_source_id AND s.workspace_id = p_workspace_id
  ) THEN
    RAISE EXCEPTION 'Experience source was not found' USING ERRCODE = 'P0002';
  END IF;
END;
$$;

CREATE FUNCTION private.assert_workspace_revision(p_workspace_id uuid, p_revision_id uuid)
RETURNS void
LANGUAGE plpgsql STABLE SECURITY INVOKER
SET search_path = public, pg_catalog AS $$
BEGIN
  PERFORM private.assert_workspace_access(p_workspace_id);
  IF NOT EXISTS (
    SELECT 1 FROM public.experience_revisions r WHERE r.id = p_revision_id AND r.workspace_id = p_workspace_id
  ) THEN
    RAISE EXCEPTION 'Experience revision was not found' USING ERRCODE = 'P0002';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION private.fill_workspace_id() FROM PUBLIC;
REVOKE ALL ON FUNCTION private.prevent_workspace_change() FROM PUBLIC;
REVOKE ALL ON FUNCTION private.assert_workspace_access(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.assert_workspace_source(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.assert_workspace_revision(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.fill_workspace_id() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.prevent_workspace_change() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.assert_workspace_access(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.assert_workspace_source(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.assert_workspace_revision(uuid, uuid) TO authenticated, service_role;

-- The existing invariant triggers also run for visitors.
GRANT EXECUTE ON FUNCTION public.set_evidence_updated_at() TO authenticated;
GRANT EXECUTE ON FUNCTION public.validate_experience_revision_source() TO authenticated;
GRANT EXECUTE ON FUNCTION public.prevent_experience_extraction_mutation() TO authenticated;
GRANT EXECUTE ON FUNCTION public.prevent_approved_experience_revision_mutation() TO authenticated;
GRANT EXECUTE ON FUNCTION public.validate_experience_revision_parent_source() TO authenticated;
GRANT EXECUTE ON FUNCTION public.validate_experience_source_pointers() TO authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- Row-level security: a visitor reaches only their own unexpired workspace.
CREATE POLICY experience_sources_own_workspace ON public.experience_sources
  FOR ALL TO authenticated
  USING (workspace_id = (SELECT public.current_workspace_id()))
  WITH CHECK (workspace_id = (SELECT public.current_workspace_id()));
CREATE POLICY experience_extractions_own_workspace ON public.experience_extractions
  FOR ALL TO authenticated
  USING (workspace_id = (SELECT public.current_workspace_id()))
  WITH CHECK (workspace_id = (SELECT public.current_workspace_id()));
CREATE POLICY experience_revisions_own_workspace ON public.experience_revisions
  FOR ALL TO authenticated
  USING (workspace_id = (SELECT public.current_workspace_id()))
  WITH CHECK (workspace_id = (SELECT public.current_workspace_id()));
CREATE POLICY experience_revision_parents_own_workspace ON public.experience_revision_parents
  FOR ALL TO authenticated
  USING (workspace_id = (SELECT public.current_workspace_id()))
  WITH CHECK (workspace_id = (SELECT public.current_workspace_id()));
CREATE POLICY experience_index_staging_own_workspace ON public.experience_index_staging
  FOR ALL TO authenticated
  USING (workspace_id = (SELECT public.current_workspace_id()))
  WITH CHECK (workspace_id = (SELECT public.current_workspace_id()));
CREATE POLICY parent_documents_own_workspace ON public.parent_documents
  FOR ALL TO authenticated
  USING (workspace_id = (SELECT public.current_workspace_id()))
  WITH CHECK (workspace_id = (SELECT public.current_workspace_id()));
CREATE POLICY document_chunks_own_workspace ON public.document_chunks
  FOR ALL TO authenticated
  USING (workspace_id = (SELECT public.current_workspace_id()))
  WITH CHECK (workspace_id = (SELECT public.current_workspace_id()));

GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.experience_sources,
  public.experience_extractions,
  public.experience_revisions,
  public.experience_revision_parents,
  public.experience_index_staging,
  public.parent_documents,
  public.document_chunks
TO authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- Demo limits enforced in the database, so a visitor calling the API directly with their own session cannot exceed
-- them either. Model-call quotas are enforced by the server before it calls a model (consume_demo_quota).
CREATE FUNCTION private.demo_limit(p_name text)
RETURNS integer
LANGUAGE sql IMMUTABLE
SET search_path = pg_catalog AS $$
  SELECT CASE p_name
    WHEN 'ttl_hours' THEN 48
    WHEN 'eval_ttl_hours' THEN 24
    WHEN 'live_sources' THEN 5
    WHEN 'storage_objects' THEN 6
  END;
$$;

CREATE FUNCTION private.workspace_kind(p_workspace_id uuid)
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_catalog AS $$
  SELECT w.kind FROM public.workspaces w WHERE w.id = p_workspace_id;
$$;

CREATE FUNCTION private.enforce_demo_source_limit()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_catalog AS $$
BEGIN
  IF private.workspace_kind(NEW.workspace_id) = 'demo' AND (
    SELECT count(*) FROM public.experience_sources s
    WHERE s.workspace_id = NEW.workspace_id AND s.deleted_at IS NULL
  ) >= private.demo_limit('live_sources') THEN
    RAISE EXCEPTION 'demo-quota-reached:sources' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER b_enforce_demo_source_limit BEFORE INSERT ON public.experience_sources
  FOR EACH ROW EXECUTE FUNCTION private.enforce_demo_source_limit();

CREATE FUNCTION private.workspace_storage_object_count(p_workspace_id uuid)
RETURNS bigint
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = storage, pg_catalog AS $$
  SELECT count(*)
  FROM storage.objects o
  WHERE o.bucket_id = 'experience-sources'
    AND o.name LIKE p_workspace_id::text || '/%';
$$;

REVOKE ALL ON FUNCTION private.demo_limit(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.workspace_kind(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.enforce_demo_source_limit() FROM PUBLIC;
REVOKE ALL ON FUNCTION private.workspace_storage_object_count(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.demo_limit(text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.workspace_kind(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.enforce_demo_source_limit() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.workspace_storage_object_count(uuid) TO authenticated, service_role;

-- ---------------------------------------------------------------------------------------------------------------
-- Storage: a visitor reaches only objects under their own workspace prefix in the private bucket.
CREATE POLICY experience_sources_own_workspace_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'experience-sources'
    AND (storage.foldername(name))[1] = (SELECT public.current_workspace_id())::text
  );
CREATE POLICY experience_sources_own_workspace_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'experience-sources'
    AND (storage.foldername(name))[1] = (SELECT public.current_workspace_id())::text
    AND private.workspace_storage_object_count((SELECT public.current_workspace_id()))
      < private.demo_limit('storage_objects')
  );
CREATE POLICY experience_sources_own_workspace_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'experience-sources'
    AND (storage.foldername(name))[1] = (SELECT public.current_workspace_id())::text
  )
  WITH CHECK (
    bucket_id = 'experience-sources'
    AND (storage.foldername(name))[1] = (SELECT public.current_workspace_id())::text
  );
CREATE POLICY experience_sources_own_workspace_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'experience-sources'
    AND (storage.foldername(name))[1] = (SELECT public.current_workspace_id())::text
  );

-- ---------------------------------------------------------------------------------------------------------------
-- Source reservation is rewritten rather than wrapped: duplicate detection and new paths are per workspace.
DROP FUNCTION public.reserve_experience_source(text, text, text, bigint, text, text);

CREATE FUNCTION public.reserve_experience_source(
  p_workspace_id uuid,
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
  workspace_prefix text;
BEGIN
  PERFORM private.assert_workspace_access(p_workspace_id);
  workspace_prefix := p_workspace_id::text || '/';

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
  IF left(normalized_path, length(workspace_prefix)) <> workspace_prefix THEN
    normalized_path := workspace_prefix || normalized_path;
  END IF;

  SELECT *
    INTO source_row
  FROM public.experience_sources
  WHERE workspace_id = p_workspace_id
    AND original_byte_sha256 = normalized_hash
    AND deleted_at IS NULL
  FOR UPDATE;

  IF FOUND THEN
    RETURN source_row;
  END IF;

  BEGIN
    INSERT INTO public.experience_sources (
      workspace_id,
      original_byte_sha256,
      original_file_name,
      original_file_type,
      original_file_size,
      storage_bucket,
      storage_path
    ) VALUES (
      p_workspace_id,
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
    WHERE workspace_id = p_workspace_id
      AND original_byte_sha256 = normalized_hash
      AND deleted_at IS NULL
    FOR UPDATE;

    IF FOUND THEN
      RETURN source_row;
    END IF;

    RAISE;
  END;
END;
$$;

REVOKE ALL ON FUNCTION public.reserve_experience_source(uuid, text, text, text, bigint, text, text)
FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reserve_experience_source(uuid, text, text, text, bigint, text, text)
TO authenticated, service_role;

-- ---------------------------------------------------------------------------------------------------------------
-- The other experience functions move unchanged to schema private. Their public replacements take p_workspace_id,
-- check that the named source or revision is in it, and delegate. Every row an implementation touches hangs off that
-- source (composite keys), so the check scopes the whole call.
ALTER FUNCTION public.reconcile_experience_source_storage(uuid, text, text, text) SET SCHEMA private;
ALTER FUNCTION public.acquire_experience_source_execution(uuid, text, integer) SET SCHEMA private;
ALTER FUNCTION public.complete_experience_source_execution(uuid, uuid, text, text, uuid, uuid, jsonb) SET SCHEMA private;
ALTER FUNCTION public.update_experience_revision_draft(uuid, integer, jsonb) SET SCHEMA private;
ALTER FUNCTION public.approve_experience_revision(uuid, uuid, integer, jsonb, text) SET SCHEMA private;
ALTER FUNCTION public.create_experience_draft_from_approved(uuid, uuid, uuid, jsonb, integer) SET SCHEMA private;
ALTER FUNCTION public.stage_experience_embeddings(uuid, uuid, uuid, jsonb) SET SCHEMA private;
ALTER FUNCTION public.publish_experience_revision(
  uuid, uuid, text, text, integer, integer, text, text, text, integer, uuid
) SET SCHEMA private;
ALTER FUNCTION public.delete_experience_source(uuid) SET SCHEMA private;
ALTER FUNCTION public.match_approved_experience_chunks(vector, double precision, integer, uuid[]) SET SCHEMA private;
ALTER FUNCTION public.match_approved_experience_chunks_hybrid(vector, text[], integer, uuid[], integer) SET SCHEMA private;
ALTER FUNCTION public.read_approved_experience_passages(uuid[], text[]) SET SCHEMA private;

GRANT EXECUTE ON FUNCTION
  private.reconcile_experience_source_storage(uuid, text, text, text),
  private.acquire_experience_source_execution(uuid, text, integer),
  private.complete_experience_source_execution(uuid, uuid, text, text, uuid, uuid, jsonb),
  private.update_experience_revision_draft(uuid, integer, jsonb),
  private.approve_experience_revision(uuid, uuid, integer, jsonb, text),
  private.create_experience_draft_from_approved(uuid, uuid, uuid, jsonb, integer),
  private.stage_experience_embeddings(uuid, uuid, uuid, jsonb),
  private.publish_experience_revision(uuid, uuid, text, text, integer, integer, text, text, text, integer, uuid),
  private.delete_experience_source(uuid),
  private.match_approved_experience_chunks(vector, double precision, integer, uuid[]),
  private.match_approved_experience_chunks_hybrid(vector, text[], integer, uuid[], integer),
  private.read_approved_experience_passages(uuid[], text[])
TO authenticated, service_role;

-- publish calls the evidence insert under the caller's role; the fill trigger gives its rows the source's workspace.
GRANT EXECUTE ON FUNCTION public.insert_project_evidence(jsonb, jsonb) TO authenticated;

CREATE FUNCTION public.reconcile_experience_source_storage(
  p_workspace_id uuid,
  p_source_id uuid,
  p_original_byte_sha256 text,
  p_storage_bucket text,
  p_storage_path text
)
RETURNS public.experience_sources
LANGUAGE sql VOLATILE SECURITY INVOKER
SET search_path = public, pg_catalog AS $$
  SELECT private.assert_workspace_source(p_workspace_id, p_source_id);
  SELECT private.reconcile_experience_source_storage(p_source_id, p_original_byte_sha256, p_storage_bucket, p_storage_path);
$$;

CREATE FUNCTION public.acquire_experience_source_execution(
  p_workspace_id uuid,
  p_source_id uuid,
  p_stage text,
  p_lease_seconds integer
)
RETURNS TABLE (
  source_id uuid,
  execution_token uuid,
  execution_stage text,
  execution_token_expires_at timestamptz,
  status text
)
LANGUAGE sql VOLATILE SECURITY INVOKER
SET search_path = public, pg_catalog AS $$
  SELECT private.assert_workspace_source(p_workspace_id, p_source_id);
  SELECT * FROM private.acquire_experience_source_execution(p_source_id, p_stage, p_lease_seconds);
$$;

CREATE FUNCTION public.complete_experience_source_execution(
  p_workspace_id uuid,
  p_source_id uuid,
  p_execution_token uuid,
  p_stage text,
  p_next_status text,
  p_latest_extraction_id uuid DEFAULT NULL,
  p_latest_draft_revision_id uuid DEFAULT NULL,
  p_failure jsonb DEFAULT NULL
)
RETURNS public.experience_sources
LANGUAGE sql VOLATILE SECURITY INVOKER
SET search_path = public, pg_catalog AS $$
  SELECT private.assert_workspace_source(p_workspace_id, p_source_id);
  SELECT private.complete_experience_source_execution(
    p_source_id, p_execution_token, p_stage, p_next_status, p_latest_extraction_id, p_latest_draft_revision_id, p_failure
  );
$$;

CREATE FUNCTION public.update_experience_revision_draft(
  p_workspace_id uuid,
  p_revision_id uuid,
  p_expected_draft_version integer,
  p_draft_json jsonb
)
RETURNS public.experience_revisions
LANGUAGE sql VOLATILE SECURITY INVOKER
SET search_path = public, pg_catalog AS $$
  SELECT private.assert_workspace_revision(p_workspace_id, p_revision_id);
  SELECT private.update_experience_revision_draft(p_revision_id, p_expected_draft_version, p_draft_json);
$$;

CREATE FUNCTION public.approve_experience_revision(
  p_workspace_id uuid,
  p_source_id uuid,
  p_revision_id uuid,
  p_expected_draft_version integer,
  p_approved_json jsonb,
  p_approved_content_hash text
)
RETURNS public.experience_revisions
LANGUAGE sql VOLATILE SECURITY INVOKER
SET search_path = public, pg_catalog AS $$
  SELECT private.assert_workspace_source(p_workspace_id, p_source_id);
  SELECT private.approve_experience_revision(
    p_source_id, p_revision_id, p_expected_draft_version, p_approved_json, p_approved_content_hash
  );
$$;

CREATE FUNCTION public.create_experience_draft_from_approved(
  p_workspace_id uuid,
  p_source_id uuid,
  p_approved_revision_id uuid,
  p_new_revision_id uuid,
  p_draft_json jsonb,
  p_draft_version integer DEFAULT 1
)
RETURNS public.experience_revisions
LANGUAGE sql VOLATILE SECURITY INVOKER
SET search_path = public, pg_catalog AS $$
  SELECT private.assert_workspace_source(p_workspace_id, p_source_id);
  SELECT private.create_experience_draft_from_approved(
    p_source_id, p_approved_revision_id, p_new_revision_id, p_draft_json, p_draft_version
  );
$$;

CREATE FUNCTION public.stage_experience_embeddings(
  p_workspace_id uuid,
  p_source_id uuid,
  p_revision_id uuid,
  p_execution_token uuid,
  p_rows jsonb
)
RETURNS integer
LANGUAGE sql VOLATILE SECURITY INVOKER
SET search_path = public, pg_catalog AS $$
  SELECT private.assert_workspace_source(p_workspace_id, p_source_id);
  SELECT private.stage_experience_embeddings(p_source_id, p_revision_id, p_execution_token, p_rows);
$$;

CREATE FUNCTION public.publish_experience_revision(
  p_workspace_id uuid,
  p_source_id uuid,
  p_revision_id uuid,
  p_plan_hash text,
  p_approved_content_hash text,
  p_expected_parent_count integer,
  p_expected_child_count integer,
  p_chunking_version text,
  p_embedding_model text,
  p_embedding_task_type text DEFAULT 'RETRIEVAL_DOCUMENT',
  p_embedding_dimensions integer DEFAULT 1536,
  p_execution_token uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE sql VOLATILE SECURITY INVOKER
SET search_path = public, pg_catalog AS $$
  SELECT private.assert_workspace_source(p_workspace_id, p_source_id);
  SELECT private.publish_experience_revision(
    p_source_id, p_revision_id, p_plan_hash, p_approved_content_hash, p_expected_parent_count, p_expected_child_count,
    p_chunking_version, p_embedding_model, p_embedding_task_type, p_embedding_dimensions, p_execution_token
  );
$$;

CREATE FUNCTION public.delete_experience_source(p_workspace_id uuid, p_source_id uuid)
RETURNS jsonb
LANGUAGE sql VOLATILE SECURITY INVOKER
SET search_path = public, pg_catalog AS $$
  SELECT private.assert_workspace_source(p_workspace_id, p_source_id);
  SELECT private.delete_experience_source(p_source_id);
$$;

-- Searches: with no source selection, search every eligible source of the workspace (the implementation's own
-- eligibility rule); a selection must name only sources of the workspace. Ranking is the implementation's, unchanged.
CREATE FUNCTION private.workspace_search_sources(p_workspace_id uuid, p_source_ids uuid[])
RETURNS uuid[]
LANGUAGE plpgsql STABLE SECURITY INVOKER
SET search_path = public, pg_catalog AS $$
DECLARE
  scoped uuid[];
BEGIN
  PERFORM private.assert_workspace_access(p_workspace_id);
  IF p_source_ids IS NULL THEN
    SELECT COALESCE(array_agg(s.id ORDER BY s.id), '{}'::uuid[])
      INTO scoped
    FROM public.experience_sources s
    JOIN public.experience_revisions r
      ON r.id = s.active_revision_id
     AND r.source_id = s.id
    WHERE s.workspace_id = p_workspace_id
      AND s.deleted_at IS NULL
      AND r.status = 'indexed'
      AND r.approved_json IS NOT NULL
      AND r.approved_content_hash IS NOT NULL
      AND EXISTS (SELECT 1 FROM public.experience_revision_parents rp WHERE rp.revision_id = r.id);
    RETURN scoped;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM unnest(p_source_ids) AS selected(id)
    WHERE NOT EXISTS (
      SELECT 1 FROM public.experience_sources s WHERE s.id = selected.id AND s.workspace_id = p_workspace_id
    )
  ) THEN
    RAISE EXCEPTION 'Selected experience source is not eligible for approved search' USING ERRCODE = '40001';
  END IF;
  RETURN p_source_ids;
END;
$$;

REVOKE ALL ON FUNCTION private.workspace_search_sources(uuid, uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.workspace_search_sources(uuid, uuid[]) TO authenticated, service_role;

CREATE FUNCTION public.match_approved_experience_chunks(
  p_workspace_id uuid,
  query_embedding vector(1536),
  match_threshold double precision DEFAULT -1,
  match_count integer DEFAULT 10,
  source_ids uuid[] DEFAULT NULL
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
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = public, extensions, pg_catalog AS $$
  SELECT *
  FROM private.match_approved_experience_chunks(
    query_embedding,
    match_threshold,
    match_count,
    private.workspace_search_sources(p_workspace_id, source_ids)
  );
$$;

CREATE FUNCTION public.match_approved_experience_chunks_hybrid(
  p_workspace_id uuid,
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
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = public, extensions, pg_catalog AS $$
  SELECT *
  FROM private.match_approved_experience_chunks_hybrid(
    query_embedding,
    key_terms,
    match_count,
    private.workspace_search_sources(p_workspace_id, source_ids),
    candidate_depth
  );
$$;

-- Passage reads drop any requested experience whose revision is not in the workspace, as a stale one is dropped.
CREATE FUNCTION public.read_approved_experience_passages(
  p_workspace_id uuid,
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
SET search_path = public, extensions, pg_catalog AS $$
#variable_conflict use_column
DECLARE
  scoped_revisions uuid[];
  scoped_experiences text[];
BEGIN
  PERFORM private.assert_workspace_access(p_workspace_id);
  IF revision_ids IS NULL OR logical_experience_ids IS NULL
     OR COALESCE(array_length(revision_ids, 1), 0) <> COALESCE(array_length(logical_experience_ids, 1), 0) THEN
    RAISE EXCEPTION 'revision_ids and logical_experience_ids must be arrays of equal length';
  END IF;

  SELECT
    COALESCE(array_agg(wanted.revision_id ORDER BY wanted.position), '{}'::uuid[]),
    COALESCE(array_agg(wanted.logical_experience_id ORDER BY wanted.position), '{}'::text[])
    INTO scoped_revisions, scoped_experiences
  FROM unnest(revision_ids, logical_experience_ids) WITH ORDINALITY
    AS wanted(revision_id, logical_experience_id, position)
  WHERE EXISTS (
    SELECT 1 FROM public.experience_revisions r
    WHERE r.id = wanted.revision_id AND r.workspace_id = p_workspace_id
  );

  RETURN QUERY
  SELECT * FROM private.read_approved_experience_passages(scoped_revisions, scoped_experiences);
END;
$$;

REVOKE ALL ON FUNCTION
  public.reconcile_experience_source_storage(uuid, uuid, text, text, text),
  public.acquire_experience_source_execution(uuid, uuid, text, integer),
  public.complete_experience_source_execution(uuid, uuid, uuid, text, text, uuid, uuid, jsonb),
  public.update_experience_revision_draft(uuid, uuid, integer, jsonb),
  public.approve_experience_revision(uuid, uuid, uuid, integer, jsonb, text),
  public.create_experience_draft_from_approved(uuid, uuid, uuid, uuid, jsonb, integer),
  public.stage_experience_embeddings(uuid, uuid, uuid, uuid, jsonb),
  public.publish_experience_revision(uuid, uuid, uuid, text, text, integer, integer, text, text, text, integer, uuid),
  public.delete_experience_source(uuid, uuid),
  public.match_approved_experience_chunks(uuid, vector, double precision, integer, uuid[]),
  public.match_approved_experience_chunks_hybrid(uuid, vector, text[], integer, uuid[], integer),
  public.read_approved_experience_passages(uuid, uuid[], text[])
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION
  public.reconcile_experience_source_storage(uuid, uuid, text, text, text),
  public.acquire_experience_source_execution(uuid, uuid, text, integer),
  public.complete_experience_source_execution(uuid, uuid, uuid, text, text, uuid, uuid, jsonb),
  public.update_experience_revision_draft(uuid, uuid, integer, jsonb),
  public.approve_experience_revision(uuid, uuid, uuid, integer, jsonb, text),
  public.create_experience_draft_from_approved(uuid, uuid, uuid, uuid, jsonb, integer),
  public.stage_experience_embeddings(uuid, uuid, uuid, uuid, jsonb),
  public.publish_experience_revision(uuid, uuid, uuid, text, text, integer, integer, text, text, text, integer, uuid),
  public.delete_experience_source(uuid, uuid),
  public.match_approved_experience_chunks(uuid, vector, double precision, integer, uuid[]),
  public.match_approved_experience_chunks_hybrid(uuid, vector, text[], integer, uuid[], integer),
  public.read_approved_experience_passages(uuid, uuid[], text[])
TO authenticated, service_role;

-- ---------------------------------------------------------------------------------------------------------------
-- Demo workspaces.

-- Returns the caller's demo workspace, creating one for a new anonymous visitor. status is 'created' until the
-- workspace has been seeded (so an interrupted seed is retried), 'active' afterwards, and 'expired' once it has
-- passed its expiry; an expired workspace is never reused.
CREATE FUNCTION public.ensure_demo_workspace()
RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public, pg_catalog AS $$
DECLARE
  caller uuid := auth.uid();
  workspace_row public.workspaces%ROWTYPE;
BEGIN
  IF caller IS NULL OR NOT COALESCE((auth.jwt() ->> 'is_anonymous')::boolean, false) THEN
    RAISE EXCEPTION 'Demo workspaces are only for anonymous visitor sessions' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO workspace_row FROM public.workspaces WHERE auth_user_id = caller;
  IF NOT FOUND THEN
    INSERT INTO public.workspaces (kind, auth_user_id, expires_at)
    VALUES ('demo', caller, now() + make_interval(hours => private.demo_limit('ttl_hours')))
    ON CONFLICT (auth_user_id) DO NOTHING;
    SELECT * INTO workspace_row FROM public.workspaces WHERE auth_user_id = caller;
  END IF;

  RETURN jsonb_build_object(
    'workspace_id', workspace_row.id,
    'expires_at', workspace_row.expires_at,
    'status', CASE
      WHEN workspace_row.expires_at <= now() THEN 'expired'
      WHEN workspace_row.seeded_at IS NULL THEN 'created'
      ELSE 'active'
    END
  );
END;
$$;

CREATE FUNCTION public.mark_demo_workspace_seeded()
RETURNS void
LANGUAGE sql VOLATILE SECURITY DEFINER
SET search_path = public, pg_catalog AS $$
  UPDATE public.workspaces
  SET seeded_at = COALESCE(seeded_at, now())
  WHERE id = public.current_workspace_id();
$$;

-- The template's single indexed sample: the identities and approved content that seeding replays in the visitor's
-- own workspace through the normal pipeline, without a model call.
CREATE FUNCTION public.read_demo_template()
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public, pg_catalog AS $$
DECLARE
  template_id constant uuid := '00000000-0000-0000-0000-000000000002';
  result jsonb;
  live_count integer;
BEGIN
  IF COALESCE(auth.role(), '') IN ('anon', 'authenticated') AND public.current_workspace_id() IS NULL THEN
    RAISE EXCEPTION 'Only demo visitors can read the demo template' USING ERRCODE = '42501';
  END IF;

  SELECT count(*) INTO live_count
  FROM public.experience_sources
  WHERE workspace_id = template_id AND deleted_at IS NULL AND active_revision_id IS NOT NULL;
  IF live_count <> 1 THEN
    RAISE EXCEPTION 'The demo template must hold exactly one indexed source, found %', live_count
      USING ERRCODE = 'P0002';
  END IF;

  SELECT jsonb_build_object(
    'source_id', s.id,
    'original_byte_sha256', s.original_byte_sha256,
    'extraction_id', r.extraction_id,
    'revision_id', r.id,
    'approved_json', r.approved_json
  )
    INTO result
  FROM public.experience_sources s
  JOIN public.experience_revisions r ON r.id = s.active_revision_id
  WHERE s.workspace_id = template_id AND s.deleted_at IS NULL;

  RETURN result;
END;
$$;

CREATE FUNCTION public.read_demo_template_embeddings()
RETURNS TABLE (embedding_text text, embedding text)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public, extensions, pg_catalog AS $$
BEGIN
  IF COALESCE(auth.role(), '') IN ('anon', 'authenticated') AND public.current_workspace_id() IS NULL THEN
    RAISE EXCEPTION 'Only demo visitors can read the demo template' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT DISTINCT ON (c.embedding_text) c.embedding_text, c.embedding::text
  FROM public.document_chunks c
  JOIN public.experience_revision_parents rp ON rp.parent_id = c.parent_id
  JOIN public.experience_sources s ON s.active_revision_id = rp.revision_id
  WHERE s.workspace_id = '00000000-0000-0000-0000-000000000002' AND s.deleted_at IS NULL
  ORDER BY c.embedding_text, c.id;
END;
$$;

-- Model-call quotas. The server calls this before every model-backed step in demo mode; a refusal names the limit.
CREATE TABLE private.demo_usage (
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('parse', 'index', 'fit_check')),
  count integer NOT NULL DEFAULT 0 CHECK (count >= 0),
  PRIMARY KEY (workspace_id, kind)
);

CREATE TABLE private.demo_daily_usage (
  day date PRIMARY KEY,
  model_requests integer NOT NULL DEFAULT 0 CHECK (model_requests >= 0)
);

REVOKE ALL ON private.demo_usage, private.demo_daily_usage FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON private.demo_usage, private.demo_daily_usage TO service_role;

CREATE FUNCTION public.consume_demo_quota(p_kind text, p_workspace_limit integer, p_global_cap integer)
RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public, pg_catalog AS $$
DECLARE
  workspace uuid := public.current_workspace_id();
  today date := (now() AT TIME ZONE 'UTC')::date;
  used integer;
  used_today integer;
BEGIN
  IF workspace IS NULL THEN
    RAISE EXCEPTION 'Demo quotas apply only to demo visitor sessions' USING ERRCODE = '42501';
  END IF;
  IF p_kind NOT IN ('parse', 'index', 'fit_check') THEN
    RAISE EXCEPTION 'Unknown demo quota kind %', p_kind USING ERRCODE = '22023';
  END IF;
  IF p_workspace_limit IS NULL OR p_workspace_limit < 0 OR p_global_cap IS NULL OR p_global_cap < 0 THEN
    RAISE EXCEPTION 'Demo quota limits must be non-negative' USING ERRCODE = '22023';
  END IF;

  INSERT INTO private.demo_daily_usage (day) VALUES (today) ON CONFLICT (day) DO NOTHING;
  SELECT model_requests INTO used_today FROM private.demo_daily_usage WHERE day = today FOR UPDATE;

  INSERT INTO private.demo_usage (workspace_id, kind) VALUES (workspace, p_kind) ON CONFLICT DO NOTHING;
  SELECT count INTO used FROM private.demo_usage WHERE workspace_id = workspace AND kind = p_kind FOR UPDATE;

  IF used_today >= p_global_cap THEN
    RETURN jsonb_build_object('allowed', false, 'limit', 'global', 'kind', p_kind);
  END IF;
  IF used >= p_workspace_limit THEN
    RETURN jsonb_build_object('allowed', false, 'limit', 'workspace', 'kind', p_kind);
  END IF;

  UPDATE private.demo_usage SET count = count + 1 WHERE workspace_id = workspace AND kind = p_kind;
  UPDATE private.demo_daily_usage SET model_requests = model_requests + 1 WHERE day = today;
  RETURN jsonb_build_object('allowed', true, 'kind', p_kind, 'used', used + 1);
END;
$$;

REVOKE ALL ON FUNCTION public.ensure_demo_workspace() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.mark_demo_workspace_seeded() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.read_demo_template() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.read_demo_template_embeddings() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.consume_demo_quota(text, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ensure_demo_workspace() TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_demo_workspace_seeded() TO authenticated;
GRANT EXECUTE ON FUNCTION public.read_demo_template() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.read_demo_template_embeddings() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.consume_demo_quota(text, integer, integer) TO authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- Service-role lifecycle: evaluation workspaces, expiry and removal.
CREATE FUNCTION public.create_eval_workspace()
RETURNS uuid
LANGUAGE sql VOLATILE SECURITY INVOKER
SET search_path = public, pg_catalog AS $$
  INSERT INTO public.workspaces (kind, expires_at)
  VALUES ('eval', now() + make_interval(hours => private.demo_limit('eval_ttl_hours')))
  RETURNING id;
$$;

CREATE FUNCTION public.list_expired_workspaces()
RETURNS TABLE (id uuid, kind text, auth_user_id uuid, expires_at timestamptz)
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = public, pg_catalog AS $$
  SELECT w.id, w.kind, w.auth_user_id, w.expires_at
  FROM public.workspaces w
  WHERE w.kind IN ('demo', 'eval') AND w.expires_at <= now()
  ORDER BY w.expires_at, w.id;
$$;

CREATE FUNCTION public.list_workspace_storage_objects(p_workspace_id uuid)
RETURNS TABLE (name text)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = storage, pg_catalog AS $$
  SELECT o.name
  FROM storage.objects o
  WHERE o.bucket_id = 'experience-sources'
    AND o.name LIKE p_workspace_id::text || '/%'
  ORDER BY o.name;
$$;

-- Removes every row of a demo or evaluation workspace, children first. Stored files are removed by the caller through
-- the Storage API beforehand (list_workspace_storage_objects).
CREATE FUNCTION public.delete_workspace(p_workspace_id uuid)
RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY INVOKER
SET search_path = public, pg_catalog AS $$
DECLARE
  workspace_kind text;
  removed_sources integer;
BEGIN
  SELECT kind INTO workspace_kind FROM public.workspaces WHERE id = p_workspace_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('workspace_id', p_workspace_id, 'deleted', false, 'reason', 'not-found');
  END IF;
  IF workspace_kind NOT IN ('demo', 'eval') THEN
    RAISE EXCEPTION 'Only demo and evaluation workspaces can be deleted' USING ERRCODE = '42501';
  END IF;

  DELETE FROM public.experience_revision_parents WHERE workspace_id = p_workspace_id;
  DELETE FROM public.experience_index_staging WHERE workspace_id = p_workspace_id;
  DELETE FROM public.document_chunks WHERE workspace_id = p_workspace_id;
  DELETE FROM public.parent_documents WHERE workspace_id = p_workspace_id;
  UPDATE public.experience_sources
  SET latest_extraction_id = NULL,
      latest_draft_revision_id = NULL,
      latest_approved_revision_id = NULL,
      active_revision_id = NULL
  WHERE workspace_id = p_workspace_id;
  DELETE FROM public.experience_revisions WHERE workspace_id = p_workspace_id;
  DELETE FROM public.experience_extractions WHERE workspace_id = p_workspace_id;
  DELETE FROM public.experience_sources WHERE workspace_id = p_workspace_id;
  GET DIAGNOSTICS removed_sources = ROW_COUNT;
  DELETE FROM private.demo_usage WHERE workspace_id = p_workspace_id;
  DELETE FROM public.workspaces WHERE id = p_workspace_id;

  RETURN jsonb_build_object('workspace_id', p_workspace_id, 'deleted', true, 'sources', removed_sources);
END;
$$;

REVOKE ALL ON FUNCTION public.create_eval_workspace() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.list_expired_workspaces() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.list_workspace_storage_objects(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.delete_workspace(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_eval_workspace() TO service_role;
GRANT EXECUTE ON FUNCTION public.list_expired_workspaces() TO service_role;
GRANT EXECUTE ON FUNCTION public.list_workspace_storage_objects(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.delete_workspace(uuid) TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON private.demo_usage TO service_role;

COMMIT;
