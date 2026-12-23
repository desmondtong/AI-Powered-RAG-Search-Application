-- Rolls back 20261223150000_agent_threads.sql (add-gap-interviewer). Execute manually, never as part of the forward
-- migration sequence, and only after both services run code from before the change.
--
-- Destructive for conversations: every saved interview, with its answers, is deleted, and so are the demo's interview
-- counts. Notes files already saved from interviews are ordinary sources and are kept.
BEGIN;
SET LOCAL search_path = public, extensions;

-- 1. Functions.
DROP FUNCTION public.prune_agent_threads();
DROP FUNCTION public.read_agent_thread(uuid, uuid);
DROP FUNCTION public.list_agent_threads(uuid, text);
DROP FUNCTION public.load_agent_checkpoint(uuid, uuid);
DROP FUNCTION public.create_agent_thread(uuid, text, text, text, integer, jsonb, boolean, integer);
DROP FUNCTION public.begin_agent_turn(uuid, uuid, text, jsonb, boolean, integer);
DROP FUNCTION public.save_agent_checkpoint(uuid, uuid, uuid, text, jsonb, jsonb);
DROP FUNCTION public.save_agent_writes(uuid, uuid, uuid, text, text, text, jsonb);
DROP FUNCTION public.complete_agent_turn(uuid, uuid, uuid, text, jsonb, jsonb, integer);
DROP FUNCTION public.release_agent_turn(uuid, uuid, uuid);
DROP FUNCTION public.delete_agent_thread(uuid, uuid);
DROP FUNCTION private.create_agent_thread(uuid, text, text, text, integer, jsonb, boolean, integer);
DROP FUNCTION private.begin_agent_turn(uuid, uuid, text, jsonb, boolean, integer);
DROP FUNCTION private.save_agent_checkpoint(uuid, uuid, uuid, text, jsonb, jsonb);
DROP FUNCTION private.save_agent_writes(uuid, uuid, uuid, text, text, text, jsonb);
DROP FUNCTION private.complete_agent_turn(uuid, uuid, uuid, text, jsonb, jsonb, integer);
DROP FUNCTION private.release_agent_turn(uuid, uuid, uuid);
DROP FUNCTION private.delete_agent_thread(uuid, uuid);
DROP FUNCTION private.assert_agent_lease(uuid, uuid, uuid);
DROP FUNCTION private.lease_agent_turn(uuid, integer);
DROP FUNCTION private.agent_thread_expiry(uuid, integer);
DROP FUNCTION private.agent_thread_json(public.agent_threads);

-- 2. The previous workspace removal, error steps, quota kinds and limits (same signatures, so grants are kept).
CREATE OR REPLACE FUNCTION public.delete_workspace(p_workspace_id uuid)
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

CREATE OR REPLACE FUNCTION public.record_demo_error(p_step text)
RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public, pg_catalog AS $$
DECLARE
  workspace uuid := public.current_workspace_id();
BEGIN
  IF workspace IS NULL THEN
    RAISE EXCEPTION 'Demo errors are recorded only for demo visitor sessions' USING ERRCODE = '42501';
  END IF;
  IF p_step IS NULL OR p_step NOT IN ('upload', 'extract', 'parse', 'index', 'fit_check') THEN
    RAISE EXCEPTION 'Unknown demo step %', p_step USING ERRCODE = '22023';
  END IF;
  UPDATE private.demo_visits
  SET errors = errors + 1, last_active_at = now()
  WHERE workspace_id = workspace;
END;
$$;

CREATE OR REPLACE FUNCTION public.consume_demo_quota(p_kind text, p_workspace_limit integer, p_global_cap integer)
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
    UPDATE private.demo_visits
    SET cap_refusals = cap_refusals + 1, last_active_at = now()
    WHERE workspace_id = workspace;
    RETURN jsonb_build_object('allowed', false, 'limit', 'global', 'kind', p_kind);
  END IF;
  IF used >= p_workspace_limit THEN
    UPDATE private.demo_visits
    SET quota_refusals = quota_refusals + 1, last_active_at = now()
    WHERE workspace_id = workspace;
    RETURN jsonb_build_object('allowed', false, 'limit', 'workspace', 'kind', p_kind);
  END IF;

  UPDATE private.demo_usage SET count = count + 1 WHERE workspace_id = workspace AND kind = p_kind;
  UPDATE private.demo_daily_usage SET model_requests = model_requests + 1 WHERE day = today;
  UPDATE private.demo_visits
  SET parses = parses + CASE WHEN p_kind = 'parse' THEN 1 ELSE 0 END,
      index_runs = index_runs + CASE WHEN p_kind = 'index' THEN 1 ELSE 0 END,
      fit_checks = fit_checks + CASE WHEN p_kind = 'fit_check' THEN 1 ELSE 0 END,
      fit_checks_after_index = fit_checks_after_index
        + CASE WHEN p_kind = 'fit_check' AND index_runs > 0 THEN 1 ELSE 0 END,
      first_fit_check_at = CASE WHEN p_kind = 'fit_check' THEN COALESCE(first_fit_check_at, now()) ELSE first_fit_check_at END,
      last_active_at = now()
  WHERE workspace_id = workspace;
  RETURN jsonb_build_object('allowed', true, 'kind', p_kind, 'used', used + 1);
END;
$$;

DELETE FROM private.demo_usage WHERE kind IN ('interview', 'interview_turn');
ALTER TABLE private.demo_usage DROP CONSTRAINT demo_usage_kind_check;
ALTER TABLE private.demo_usage ADD CONSTRAINT demo_usage_kind_check CHECK (kind IN ('parse', 'index', 'fit_check'));

CREATE OR REPLACE FUNCTION private.demo_limit(p_name text)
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

-- 3. Tables.
DROP TABLE public.agent_checkpoint_writes;
DROP TABLE public.agent_checkpoints;
DROP TABLE public.agent_threads;

COMMIT;
