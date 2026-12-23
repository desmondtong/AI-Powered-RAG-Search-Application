-- Saved agent conversations (add-gap-interviewer).
--
-- An agent can stop for a person and continue later, on any server instance. One agent_threads row per conversation
-- holds what it waits for and the reply being worked on; agent_checkpoints and agent_checkpoint_writes hold only the
-- latest LangGraph state, as plain JSON.
--   * Visitors may read rows of their own workspace (RLS) and have no direct write grant on any of the three tables.
--   * Every write goes through a public function that runs as the caller and calls private.assert_workspace_access,
--     then an implementation in schema private that runs as the owner. The check must stay in the public function: it
--     looks at current_user, which inside a SECURITY DEFINER function is the owner, never the visitor.
--   * State is written only under the lease that begin_agent_turn handed out.
--   * Model turns of a demo workspace are counted here, in a table a visitor cannot write.
BEGIN;
SET LOCAL search_path = public, extensions;

-- ---------------------------------------------------------------------------------------------------------------
-- Tables.
CREATE TABLE public.agent_threads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id),
  kind text NOT NULL CHECK (kind IN ('gap-interview')),
  caller_ref text NOT NULL CHECK (length(caller_ref) BETWEEN 1 AND 200),
  title text NOT NULL DEFAULT '' CHECK (length(title) <= 300),
  format_version integer NOT NULL CHECK (format_version > 0),
  status text NOT NULL CHECK (status IN ('running', 'waiting', 'finished', 'failed')),
  turn integer NOT NULL DEFAULT 0 CHECK (turn >= 0),
  model_turns integer NOT NULL DEFAULT 0 CHECK (model_turns >= 0),
  pending jsonb,
  pending_input jsonb,
  input_uses_model boolean NOT NULL DEFAULT false,
  last_reply_to text,
  last_input_md5 text,
  lease_token uuid,
  lease_expires_at timestamptz,
  result jsonb,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, workspace_id),
  UNIQUE (workspace_id, kind, caller_ref),
  -- An accepted input that has not been worked through is exactly what "running" means, so it cannot be lost.
  CHECK ((status = 'running') = (pending_input IS NOT NULL)),
  CHECK (status <> 'waiting' OR (pending ->> 'id') IS NOT NULL),
  CHECK ((lease_token IS NULL) = (lease_expires_at IS NULL))
);
CREATE INDEX agent_threads_expires_at_idx ON public.agent_threads (expires_at);

CREATE TABLE public.agent_checkpoints (
  thread_id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL,
  checkpoint_id text NOT NULL,
  checkpoint jsonb NOT NULL,
  metadata jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (thread_id, workspace_id) REFERENCES public.agent_threads (id, workspace_id) ON DELETE CASCADE
);
CREATE INDEX agent_checkpoints_workspace_id_idx ON public.agent_checkpoints (workspace_id);

CREATE TABLE public.agent_checkpoint_writes (
  thread_id uuid NOT NULL,
  workspace_id uuid NOT NULL,
  checkpoint_id text NOT NULL,
  task_id text NOT NULL,
  idx integer NOT NULL,
  task_path text NOT NULL DEFAULT '',
  channel text NOT NULL,
  value jsonb NOT NULL,
  PRIMARY KEY (thread_id, checkpoint_id, task_id, idx),
  FOREIGN KEY (thread_id, workspace_id) REFERENCES public.agent_threads (id, workspace_id) ON DELETE CASCADE
);
CREATE INDEX agent_checkpoint_writes_workspace_id_idx ON public.agent_checkpoint_writes (workspace_id);

CREATE TRIGGER a_prevent_workspace_change BEFORE UPDATE OF workspace_id ON public.agent_threads
  FOR EACH ROW EXECUTE FUNCTION private.prevent_workspace_change();

ALTER TABLE public.agent_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_checkpoints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_checkpoint_writes ENABLE ROW LEVEL SECURITY;
CREATE POLICY agent_threads_own_workspace ON public.agent_threads
  FOR SELECT TO authenticated USING (workspace_id = (SELECT public.current_workspace_id()));
CREATE POLICY agent_checkpoints_own_workspace ON public.agent_checkpoints
  FOR SELECT TO authenticated USING (workspace_id = (SELECT public.current_workspace_id()));
CREATE POLICY agent_checkpoint_writes_own_workspace ON public.agent_checkpoint_writes
  FOR SELECT TO authenticated USING (workspace_id = (SELECT public.current_workspace_id()));
REVOKE ALL ON public.agent_threads, public.agent_checkpoints, public.agent_checkpoint_writes FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.agent_threads, public.agent_checkpoints, public.agent_checkpoint_writes TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.agent_threads, public.agent_checkpoints, public.agent_checkpoint_writes TO service_role;

-- ---------------------------------------------------------------------------------------------------------------
-- Demo limits, quota kinds, error steps and workspace removal: the current definitions with interviews added.
CREATE OR REPLACE FUNCTION private.demo_limit(p_name text)
RETURNS integer
LANGUAGE sql IMMUTABLE
SET search_path = pg_catalog AS $$
  SELECT CASE p_name
    WHEN 'ttl_hours' THEN 48
    WHEN 'eval_ttl_hours' THEN 24
    WHEN 'live_sources' THEN 5
    WHEN 'storage_objects' THEN 6
    WHEN 'interviews' THEN 3
    WHEN 'interview_model_turns' THEN 20
  END;
$$;

ALTER TABLE private.demo_usage DROP CONSTRAINT demo_usage_kind_check;
ALTER TABLE private.demo_usage ADD CONSTRAINT demo_usage_kind_check
  CHECK (kind IN ('parse', 'index', 'fit_check', 'interview', 'interview_turn'));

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
  IF p_kind NOT IN ('parse', 'index', 'fit_check', 'interview') THEN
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
  IF p_step IS NULL OR p_step NOT IN ('upload', 'extract', 'parse', 'index', 'fit_check', 'interview') THEN
    RAISE EXCEPTION 'Unknown demo step %', p_step USING ERRCODE = '22023';
  END IF;
  UPDATE private.demo_visits
  SET errors = errors + 1, last_active_at = now()
  WHERE workspace_id = workspace;
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_workspace(p_workspace_id uuid)
RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY INVOKER
SET search_path = public, pg_catalog AS $$
DECLARE
  workspace_kind text;
  removed_sources integer;
  removed_threads integer;
BEGIN
  SELECT kind INTO workspace_kind FROM public.workspaces WHERE id = p_workspace_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('workspace_id', p_workspace_id, 'deleted', false, 'reason', 'not-found');
  END IF;
  IF workspace_kind NOT IN ('demo', 'eval') THEN
    RAISE EXCEPTION 'Only demo and evaluation workspaces can be deleted' USING ERRCODE = '42501';
  END IF;

  DELETE FROM public.agent_threads WHERE workspace_id = p_workspace_id;
  GET DIAGNOSTICS removed_threads = ROW_COUNT;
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

  RETURN jsonb_build_object('workspace_id', p_workspace_id, 'deleted', true, 'sources', removed_sources, 'threads', removed_threads);
END;
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- Implementations (schema private, run as the owner, not reachable through the API).

-- The thread as callers see it: without its lease token or the internal repeat markers.
CREATE FUNCTION private.agent_thread_json(t public.agent_threads)
RETURNS jsonb
LANGUAGE sql STABLE
SET search_path = public, pg_catalog AS $$
  SELECT to_jsonb(t) - 'lease_token' - 'last_input_md5' - 'last_reply_to' - 'workspace_id';
$$;

-- No conversation outlives its workspace.
CREATE FUNCTION private.agent_thread_expiry(p_workspace_id uuid, p_ttl_seconds integer)
RETURNS timestamptz
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public, pg_catalog AS $$
BEGIN
  IF p_ttl_seconds IS NULL OR p_ttl_seconds < 60 OR p_ttl_seconds > 366 * 86400 THEN
    RAISE EXCEPTION 'The conversation lifetime must be between one minute and 366 days' USING ERRCODE = '22023';
  END IF;
  RETURN LEAST(
    now() + make_interval(secs => p_ttl_seconds),
    (SELECT w.expires_at FROM public.workspaces w WHERE w.id = p_workspace_id)
  );
END;
$$;

-- Takes the lease for the stored input, and decides whether this turn may call a model. Outside the demo that is the
-- application's limit alone. In the demo a turn that would exceed the limit still runs, without a model, so that the
-- conversation can be brought to an end. Turns are allowed per interview that consume_demo_quota admitted: a thread
-- created without one gets none, and deleting a thread gives none back.
CREATE FUNCTION private.lease_agent_turn(p_thread_id uuid, p_lease_seconds integer)
RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public, pg_catalog AS $$
DECLARE
  t public.agent_threads%ROWTYPE;
  admitted integer;
  used integer;
  allowed boolean;
BEGIN
  IF p_lease_seconds IS NULL OR p_lease_seconds < 1 OR p_lease_seconds > 900 THEN
    RAISE EXCEPTION 'A lease must be between 1 and 900 seconds' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO t FROM public.agent_threads WHERE id = p_thread_id FOR UPDATE;
  allowed := t.input_uses_model;
  IF allowed AND private.workspace_kind(t.workspace_id) = 'demo' THEN
    INSERT INTO private.demo_usage (workspace_id, kind) VALUES (t.workspace_id, 'interview_turn') ON CONFLICT DO NOTHING;
    SELECT count INTO used FROM private.demo_usage
    WHERE workspace_id = t.workspace_id AND kind = 'interview_turn' FOR UPDATE;
    SELECT count INTO admitted FROM private.demo_usage WHERE workspace_id = t.workspace_id AND kind = 'interview';
    allowed := t.model_turns < private.demo_limit('interview_model_turns')
      AND used < LEAST(COALESCE(admitted, 0), private.demo_limit('interviews')) * private.demo_limit('interview_model_turns');
    IF allowed THEN
      UPDATE private.demo_usage SET count = count + 1 WHERE workspace_id = t.workspace_id AND kind = 'interview_turn';
    END IF;
  END IF;
  UPDATE public.agent_threads
  SET lease_token = gen_random_uuid(),
      lease_expires_at = clock_timestamp() + make_interval(secs => p_lease_seconds),
      model_turns = model_turns + CASE WHEN allowed THEN 1 ELSE 0 END,
      updated_at = now()
  WHERE id = p_thread_id
  RETURNING * INTO t;
  RETURN jsonb_build_object('lease_token', t.lease_token, 'model_allowed', allowed, 'thread', private.agent_thread_json(t));
END;
$$;

CREATE FUNCTION private.create_agent_thread(
  p_workspace_id uuid, p_kind text, p_caller_ref text, p_title text, p_format_version integer, p_input jsonb,
  p_uses_model boolean, p_ttl_seconds integer
)
RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public, pg_catalog AS $$
DECLARE
  t public.agent_threads%ROWTYPE;
BEGIN
  IF p_input IS NULL OR octet_length(p_input::text) > 262144 THEN
    RAISE EXCEPTION 'agent-thread-too-large' USING ERRCODE = 'P0001';
  END IF;
  -- One start at a time per workspace, so that repeats and the limit below are exact.
  PERFORM pg_advisory_xact_lock(hashtextextended('agent-threads:' || p_workspace_id::text, 0));
  DELETE FROM public.agent_threads
  WHERE workspace_id = p_workspace_id AND kind = p_kind AND caller_ref = p_caller_ref AND expires_at <= now();
  SELECT * INTO t FROM public.agent_threads
  WHERE workspace_id = p_workspace_id AND kind = p_kind AND caller_ref = p_caller_ref;
  IF FOUND THEN
    RETURN jsonb_build_object('created', false, 'thread', private.agent_thread_json(t));
  END IF;
  -- Ten unfinished conversations; in the demo ten of any status, so that storage stays bounded.
  IF (
    SELECT count(*) FROM public.agent_threads a
    WHERE a.workspace_id = p_workspace_id AND a.expires_at > now()
      AND (a.status IN ('running', 'waiting') OR private.workspace_kind(p_workspace_id) = 'demo')
  ) >= 10 THEN
    RAISE EXCEPTION 'agent-thread-limit' USING ERRCODE = 'P0001';
  END IF;
  INSERT INTO public.agent_threads (
    workspace_id, kind, caller_ref, title, format_version, status, pending_input, input_uses_model, expires_at
  ) VALUES (
    p_workspace_id, p_kind, p_caller_ref, COALESCE(p_title, ''), p_format_version, 'running', p_input,
    COALESCE(p_uses_model, false), private.agent_thread_expiry(p_workspace_id, p_ttl_seconds)
  ) RETURNING * INTO t;
  RETURN jsonb_build_object('created', true, 'thread', private.agent_thread_json(t));
END;
$$;

CREATE FUNCTION private.begin_agent_turn(
  p_workspace_id uuid, p_thread_id uuid, p_reply_to text, p_input jsonb, p_uses_model boolean, p_lease_seconds integer
)
RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public, pg_catalog AS $$
DECLARE
  t public.agent_threads%ROWTYPE;
  same boolean;
BEGIN
  SELECT * INTO t FROM public.agent_threads
  WHERE id = p_thread_id AND workspace_id = p_workspace_id AND expires_at > now()
  FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('outcome', 'not-found');
  END IF;

  IF t.status = 'running' THEN
    same := p_input IS NOT NULL AND p_input = t.pending_input AND p_reply_to IS NOT DISTINCT FROM t.pending ->> 'id';
    IF t.lease_expires_at > clock_timestamp() THEN
      RETURN jsonb_build_object('outcome', 'busy', 'same_input', same, 'thread', private.agent_thread_json(t));
    END IF;
    -- Whoever asks, the accepted input goes first.
    RETURN jsonb_build_object('outcome', 'recovered', 'same_input', same) || private.lease_agent_turn(t.id, p_lease_seconds);
  END IF;

  IF p_input IS NULL THEN
    RETURN jsonb_build_object('outcome', 'idle', 'thread', private.agent_thread_json(t));
  END IF;
  IF t.status <> 'waiting' OR p_reply_to IS DISTINCT FROM t.pending ->> 'id' THEN
    RETURN jsonb_build_object(
      'outcome', CASE WHEN p_reply_to = t.last_reply_to AND md5(p_input::text) = t.last_input_md5 THEN 'applied' ELSE 'stale' END,
      'thread', private.agent_thread_json(t)
    );
  END IF;
  IF octet_length(p_input::text) > 262144 THEN
    RAISE EXCEPTION 'agent-thread-too-large' USING ERRCODE = 'P0001';
  END IF;
  UPDATE public.agent_threads
  SET status = 'running', pending_input = p_input, input_uses_model = COALESCE(p_uses_model, false)
  WHERE id = t.id;
  RETURN jsonb_build_object('outcome', 'started') || private.lease_agent_turn(t.id, p_lease_seconds);
END;
$$;

-- Locks a thread for a write under its lease. An expired lease is refused even if nobody has taken it over.
CREATE FUNCTION private.assert_agent_lease(p_workspace_id uuid, p_thread_id uuid, p_lease_token uuid)
RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public, pg_catalog AS $$
BEGIN
  PERFORM 1 FROM public.agent_threads
  WHERE id = p_thread_id AND workspace_id = p_workspace_id AND status = 'running'
    AND lease_token = p_lease_token AND lease_expires_at > clock_timestamp()
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'agent-lease-lost' USING ERRCODE = 'P0001';
  END IF;
END;
$$;

-- Replaces the thread's checkpoint, and with it the pending writes of the one before.
CREATE FUNCTION private.save_agent_checkpoint(
  p_workspace_id uuid, p_thread_id uuid, p_lease_token uuid, p_checkpoint_id text, p_checkpoint jsonb, p_metadata jsonb
)
RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public, pg_catalog AS $$
BEGIN
  PERFORM private.assert_agent_lease(p_workspace_id, p_thread_id, p_lease_token);
  IF octet_length(p_checkpoint::text) + octet_length(p_metadata::text) > 1048576 THEN
    RAISE EXCEPTION 'agent-thread-too-large' USING ERRCODE = 'P0001';
  END IF;
  INSERT INTO public.agent_checkpoints (thread_id, workspace_id, checkpoint_id, checkpoint, metadata)
  VALUES (p_thread_id, p_workspace_id, p_checkpoint_id, p_checkpoint, p_metadata)
  ON CONFLICT (thread_id) DO UPDATE
  SET checkpoint_id = EXCLUDED.checkpoint_id, checkpoint = EXCLUDED.checkpoint, metadata = EXCLUDED.metadata, updated_at = now();
  DELETE FROM public.agent_checkpoint_writes WHERE thread_id = p_thread_id AND checkpoint_id <> p_checkpoint_id;
END;
$$;

-- p_writes is [{"idx", "channel", "value"}]. A task's ordinary writes (idx >= 0) are kept as first written; LangGraph's
-- special ones (errors, interrupts, resumes) are replaced, as its own savers do.
CREATE FUNCTION private.save_agent_writes(
  p_workspace_id uuid, p_thread_id uuid, p_lease_token uuid, p_checkpoint_id text, p_task_id text, p_task_path text, p_writes jsonb
)
RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public, pg_catalog AS $$
BEGIN
  PERFORM private.assert_agent_lease(p_workspace_id, p_thread_id, p_lease_token);
  IF NOT EXISTS (SELECT 1 FROM public.agent_checkpoints WHERE thread_id = p_thread_id AND checkpoint_id = p_checkpoint_id) THEN
    RAISE EXCEPTION 'agent-checkpoint-superseded' USING ERRCODE = 'P0001';
  END IF;
  IF octet_length(p_writes::text) > 1048576 THEN
    RAISE EXCEPTION 'agent-thread-too-large' USING ERRCODE = 'P0001';
  END IF;
  INSERT INTO public.agent_checkpoint_writes AS w (thread_id, workspace_id, checkpoint_id, task_id, idx, task_path, channel, value)
  SELECT p_thread_id, p_workspace_id, p_checkpoint_id, p_task_id, (item ->> 'idx')::integer, COALESCE(p_task_path, ''),
    item ->> 'channel', item -> 'value'
  FROM jsonb_array_elements(p_writes) AS item
  ON CONFLICT (thread_id, checkpoint_id, task_id, idx) DO UPDATE
  SET task_path = EXCLUDED.task_path, channel = EXCLUDED.channel, value = EXCLUDED.value
  WHERE w.idx < 0;
  IF (SELECT count(*) FROM public.agent_checkpoint_writes WHERE thread_id = p_thread_id) > 200 THEN
    RAISE EXCEPTION 'agent-thread-too-large' USING ERRCODE = 'P0001';
  END IF;
END;
$$;

CREATE FUNCTION private.complete_agent_turn(
  p_workspace_id uuid, p_thread_id uuid, p_lease_token uuid, p_status text, p_pending jsonb, p_result jsonb, p_ttl_seconds integer
)
RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public, pg_catalog AS $$
DECLARE
  t public.agent_threads%ROWTYPE;
BEGIN
  PERFORM private.assert_agent_lease(p_workspace_id, p_thread_id, p_lease_token);
  IF p_status IS NULL OR p_status NOT IN ('waiting', 'finished', 'failed') THEN
    RAISE EXCEPTION 'A turn ends waiting, finished or failed' USING ERRCODE = '22023';
  END IF;
  IF COALESCE(octet_length(p_pending::text), 0) + COALESCE(octet_length(p_result::text), 0) > 262144 THEN
    RAISE EXCEPTION 'agent-thread-too-large' USING ERRCODE = 'P0001';
  END IF;
  UPDATE public.agent_threads
  SET status = p_status,
      turn = turn + 1,
      last_reply_to = pending ->> 'id',
      last_input_md5 = md5(pending_input::text),
      pending = CASE WHEN p_status = 'waiting' THEN p_pending END,
      pending_input = NULL,
      lease_token = NULL,
      lease_expires_at = NULL,
      result = p_result,
      expires_at = private.agent_thread_expiry(p_workspace_id, p_ttl_seconds),
      updated_at = now()
  WHERE id = p_thread_id
  RETURNING * INTO t;
  RETURN private.agent_thread_json(t);
END;
$$;

-- Ends the lease after a failed step and keeps the input, so that the next request can continue at once.
CREATE FUNCTION private.release_agent_turn(p_workspace_id uuid, p_thread_id uuid, p_lease_token uuid)
RETURNS void
LANGUAGE sql VOLATILE SECURITY DEFINER
SET search_path = public, pg_catalog AS $$
  UPDATE public.agent_threads
  SET lease_token = NULL, lease_expires_at = NULL, updated_at = now()
  WHERE id = p_thread_id AND workspace_id = p_workspace_id AND lease_token = p_lease_token;
$$;

CREATE FUNCTION private.delete_agent_thread(p_workspace_id uuid, p_thread_id uuid)
RETURNS boolean
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public, pg_catalog AS $$
BEGIN
  DELETE FROM public.agent_threads WHERE id = p_thread_id AND workspace_id = p_workspace_id;
  RETURN FOUND;
END;
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- Public functions. Each runs as the caller, checks the workspace, and delegates.
CREATE FUNCTION public.create_agent_thread(
  p_workspace_id uuid, p_kind text, p_caller_ref text, p_title text, p_format_version integer, p_input jsonb, p_uses_model boolean, p_ttl_seconds integer
)
RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY INVOKER
SET search_path = public, pg_catalog AS $$
BEGIN
  PERFORM private.assert_workspace_access(p_workspace_id);
  RETURN private.create_agent_thread(p_workspace_id, p_kind, p_caller_ref, p_title, p_format_version, p_input, p_uses_model, p_ttl_seconds);
END;
$$;

CREATE FUNCTION public.begin_agent_turn(
  p_workspace_id uuid, p_thread_id uuid, p_reply_to text, p_input jsonb, p_uses_model boolean, p_lease_seconds integer
)
RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY INVOKER
SET search_path = public, pg_catalog AS $$
BEGIN
  PERFORM private.assert_workspace_access(p_workspace_id);
  RETURN private.begin_agent_turn(p_workspace_id, p_thread_id, p_reply_to, p_input, p_uses_model, p_lease_seconds);
END;
$$;

CREATE FUNCTION public.save_agent_checkpoint(
  p_workspace_id uuid, p_thread_id uuid, p_lease_token uuid, p_checkpoint_id text, p_checkpoint jsonb, p_metadata jsonb
)
RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY INVOKER
SET search_path = public, pg_catalog AS $$
BEGIN
  PERFORM private.assert_workspace_access(p_workspace_id);
  PERFORM private.save_agent_checkpoint(p_workspace_id, p_thread_id, p_lease_token, p_checkpoint_id, p_checkpoint, p_metadata);
END;
$$;

CREATE FUNCTION public.save_agent_writes(
  p_workspace_id uuid, p_thread_id uuid, p_lease_token uuid, p_checkpoint_id text, p_task_id text, p_task_path text, p_writes jsonb
)
RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY INVOKER
SET search_path = public, pg_catalog AS $$
BEGIN
  PERFORM private.assert_workspace_access(p_workspace_id);
  PERFORM private.save_agent_writes(p_workspace_id, p_thread_id, p_lease_token, p_checkpoint_id, p_task_id, p_task_path, p_writes);
END;
$$;

CREATE FUNCTION public.complete_agent_turn(
  p_workspace_id uuid, p_thread_id uuid, p_lease_token uuid, p_status text, p_pending jsonb, p_result jsonb, p_ttl_seconds integer
)
RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY INVOKER
SET search_path = public, pg_catalog AS $$
BEGIN
  PERFORM private.assert_workspace_access(p_workspace_id);
  RETURN private.complete_agent_turn(p_workspace_id, p_thread_id, p_lease_token, p_status, p_pending, p_result, p_ttl_seconds);
END;
$$;

CREATE FUNCTION public.release_agent_turn(
  p_workspace_id uuid, p_thread_id uuid, p_lease_token uuid
)
RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY INVOKER
SET search_path = public, pg_catalog AS $$
BEGIN
  PERFORM private.assert_workspace_access(p_workspace_id);
  PERFORM private.release_agent_turn(p_workspace_id, p_thread_id, p_lease_token);
END;
$$;

CREATE FUNCTION public.delete_agent_thread(
  p_workspace_id uuid, p_thread_id uuid
)
RETURNS boolean
LANGUAGE plpgsql VOLATILE SECURITY INVOKER
SET search_path = public, pg_catalog AS $$
BEGIN
  PERFORM private.assert_workspace_access(p_workspace_id);
  RETURN private.delete_agent_thread(p_workspace_id, p_thread_id);
END;
$$;

-- Reads run as the caller, so RLS confines visitors as well. An expired thread reads as unknown.
CREATE FUNCTION public.read_agent_thread(p_workspace_id uuid, p_thread_id uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER
SET search_path = public, pg_catalog AS $$
BEGIN
  PERFORM private.assert_workspace_access(p_workspace_id);
  RETURN (
    SELECT private.agent_thread_json(t) FROM public.agent_threads t
    WHERE t.id = p_thread_id AND t.workspace_id = p_workspace_id AND t.expires_at > now()
  );
END;
$$;

CREATE FUNCTION public.list_agent_threads(p_workspace_id uuid, p_kind text)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER
SET search_path = public, pg_catalog AS $$
BEGIN
  PERFORM private.assert_workspace_access(p_workspace_id);
  RETURN COALESCE((
    SELECT jsonb_agg(private.agent_thread_json(t) ORDER BY t.updated_at DESC, t.id)
    FROM public.agent_threads t
    WHERE t.workspace_id = p_workspace_id AND t.kind = p_kind AND t.expires_at > now()
  ), '[]'::jsonb);
END;
$$;

-- The checkpoint with its pending writes, in the order LangGraph applies them (code points, hence COLLATE "C").
CREATE FUNCTION public.load_agent_checkpoint(p_workspace_id uuid, p_thread_id uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER
SET search_path = public, pg_catalog AS $$
BEGIN
  PERFORM private.assert_workspace_access(p_workspace_id);
  RETURN (
    SELECT jsonb_build_object(
      'checkpoint_id', c.checkpoint_id,
      'checkpoint', c.checkpoint,
      'metadata', c.metadata,
      'writes', COALESCE((
        SELECT jsonb_agg(
          jsonb_build_object('task_id', w.task_id, 'channel', w.channel, 'value', w.value)
          ORDER BY w.task_path COLLATE "C", w.task_id COLLATE "C", w.idx
        )
        FROM public.agent_checkpoint_writes w
        WHERE w.thread_id = c.thread_id AND w.workspace_id = p_workspace_id AND w.checkpoint_id = c.checkpoint_id
      ), '[]'::jsonb)
    )
    FROM public.agent_checkpoints c
    JOIN public.agent_threads t ON t.id = c.thread_id AND t.expires_at > now()
    WHERE c.thread_id = p_thread_id AND c.workspace_id = p_workspace_id
  );
END;
$$;

-- Run by the hourly cleanup job.
CREATE FUNCTION public.prune_agent_threads()
RETURNS integer
LANGUAGE plpgsql VOLATILE SECURITY INVOKER
SET search_path = public, pg_catalog AS $$
DECLARE
  removed integer;
BEGIN
  DELETE FROM public.agent_threads WHERE expires_at <= now();
  GET DIAGNOSTICS removed = ROW_COUNT;
  RETURN removed;
END;
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- Grants. The helpers are called only by implementations that run as the owner, except the row projection.
REVOKE ALL ON FUNCTION
  private.agent_thread_json(public.agent_threads),
  private.agent_thread_expiry(uuid, integer),
  private.lease_agent_turn(uuid, integer),
  private.assert_agent_lease(uuid, uuid, uuid),
  private.create_agent_thread(uuid, text, text, text, integer, jsonb, boolean, integer),
  private.begin_agent_turn(uuid, uuid, text, jsonb, boolean, integer),
  private.save_agent_checkpoint(uuid, uuid, uuid, text, jsonb, jsonb),
  private.save_agent_writes(uuid, uuid, uuid, text, text, text, jsonb),
  private.complete_agent_turn(uuid, uuid, uuid, text, jsonb, jsonb, integer),
  private.release_agent_turn(uuid, uuid, uuid),
  private.delete_agent_thread(uuid, uuid)
FROM PUBLIC;
GRANT EXECUTE ON FUNCTION
  private.agent_thread_json(public.agent_threads),
  private.create_agent_thread(uuid, text, text, text, integer, jsonb, boolean, integer),
  private.begin_agent_turn(uuid, uuid, text, jsonb, boolean, integer),
  private.save_agent_checkpoint(uuid, uuid, uuid, text, jsonb, jsonb),
  private.save_agent_writes(uuid, uuid, uuid, text, text, text, jsonb),
  private.complete_agent_turn(uuid, uuid, uuid, text, jsonb, jsonb, integer),
  private.release_agent_turn(uuid, uuid, uuid),
  private.delete_agent_thread(uuid, uuid)
TO authenticated, service_role;
REVOKE ALL ON FUNCTION
  public.create_agent_thread(uuid, text, text, text, integer, jsonb, boolean, integer),
  public.begin_agent_turn(uuid, uuid, text, jsonb, boolean, integer),
  public.save_agent_checkpoint(uuid, uuid, uuid, text, jsonb, jsonb),
  public.save_agent_writes(uuid, uuid, uuid, text, text, text, jsonb),
  public.complete_agent_turn(uuid, uuid, uuid, text, jsonb, jsonb, integer),
  public.release_agent_turn(uuid, uuid, uuid),
  public.delete_agent_thread(uuid, uuid),
  public.read_agent_thread(uuid, uuid),
  public.list_agent_threads(uuid, text),
  public.load_agent_checkpoint(uuid, uuid)
FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION
  public.create_agent_thread(uuid, text, text, text, integer, jsonb, boolean, integer),
  public.begin_agent_turn(uuid, uuid, text, jsonb, boolean, integer),
  public.save_agent_checkpoint(uuid, uuid, uuid, text, jsonb, jsonb),
  public.save_agent_writes(uuid, uuid, uuid, text, text, text, jsonb),
  public.complete_agent_turn(uuid, uuid, uuid, text, jsonb, jsonb, integer),
  public.release_agent_turn(uuid, uuid, uuid),
  public.delete_agent_thread(uuid, uuid),
  public.read_agent_thread(uuid, uuid),
  public.list_agent_threads(uuid, text),
  public.load_agent_checkpoint(uuid, uuid)
TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.prune_agent_threads() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prune_agent_threads() TO service_role;

COMMIT;
