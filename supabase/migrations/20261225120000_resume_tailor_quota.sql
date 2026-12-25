-- Demo limit for resume bullets (add-resume-tailor, design D10).
--
-- Adds the quota kind and error step resume_tailor, and counts admitted runs on the visit. Both functions are the
-- definitions of 20261223150000_agent_threads.sql with that kind added; signatures, and so grants, are unchanged.
-- interview_turn stays a kind that only the database counts.
BEGIN;
SET LOCAL search_path = public, extensions;

ALTER TABLE private.demo_visits
  ADD COLUMN tailoring_runs integer NOT NULL DEFAULT 0 CHECK (tailoring_runs >= 0);

ALTER TABLE private.demo_usage DROP CONSTRAINT demo_usage_kind_check;
ALTER TABLE private.demo_usage ADD CONSTRAINT demo_usage_kind_check
  CHECK (kind IN ('parse', 'index', 'fit_check', 'interview', 'interview_turn', 'resume_tailor'));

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
  IF p_kind NOT IN ('parse', 'index', 'fit_check', 'interview', 'resume_tailor') THEN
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
      tailoring_runs = tailoring_runs + CASE WHEN p_kind = 'resume_tailor' THEN 1 ELSE 0 END,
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
  IF p_step IS NULL OR p_step NOT IN ('upload', 'extract', 'parse', 'index', 'fit_check', 'interview', 'resume_tailor') THEN
    RAISE EXCEPTION 'Unknown demo step %', p_step USING ERRCODE = '22023';
  END IF;
  UPDATE private.demo_visits
  SET errors = errors + 1, last_active_at = now()
  WHERE workspace_id = workspace;
END;
$$;

COMMIT;
