-- Rolls back 20261221090000_demo_analytics.sql (add-demo-analytics). Execute manually, never as part of the forward
-- migration sequence. Order relative to redeploying the previous image does not matter: the restored
-- ensure_demo_workspace() takes no argument, and PostgREST reports an unknown argument only to a build that sends one,
-- which fails closed for that request and then works again once the previous image is live.
--
-- Destructive for analytics only: every visit record and daily refused sign-in count is dropped. Workspaces, quotas
-- and daily model-call counts are kept.
BEGIN;
SET LOCAL search_path = public, extensions;

-- 1. Owner-only, visitor and anonymous functions.
DROP FUNCTION public.read_demo_activity(integer, integer, bigint);
DROP FUNCTION public.prune_demo_analytics(integer);
DROP FUNCTION public.record_demo_error(text);
DROP FUNCTION public.record_demo_signin_refused();

-- 2. The upload trigger.
DROP TRIGGER c_count_demo_upload ON public.experience_sources;
DROP FUNCTION private.count_demo_upload();

-- 3. The previous ensure_demo_workspace().
DROP FUNCTION public.ensure_demo_workspace(jsonb);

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

REVOKE ALL ON FUNCTION public.ensure_demo_workspace() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ensure_demo_workspace() TO authenticated;

-- 4. The previous consume_demo_quota body (same signature, so grants are kept).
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

-- 5. Helpers, the column and the table.
DROP FUNCTION private.demo_visit_text(jsonb, text, integer);
DROP FUNCTION private.demo_upload_sample_sha256();
ALTER TABLE private.demo_daily_usage DROP COLUMN signin_refusals;
DROP TABLE private.demo_visits;

COMMIT;
