-- Demo analytics (add-demo-analytics).
--
-- One durable row per demo visitor in private.demo_visits, written only by the security-definer functions that
-- already guard each demo action, so the counts cannot drift from what happened:
--   * ensure_demo_workspace stores the visitor's source, device and rough location when it creates the workspace;
--   * consume_demo_quota counts parse, index and fit-check calls, and quota and daily-cap refusals;
--   * an AFTER INSERT trigger on experience_sources counts sample and own uploads (never seeding);
--   * record_demo_error counts server errors in a visitor's steps;
--   * record_demo_signin_refused counts, per day, page loads that could not start an anonymous session.
-- The row has no foreign key to public.workspaces, so delete_workspace leaves it in place. No IP address or full
-- user-agent string is ever stored. read_demo_activity (the owner's activity page) and prune_demo_analytics (the
-- hourly cleanup job, 365-day retention) are for the service role only.
BEGIN;
SET LOCAL search_path = public, extensions;

-- ---------------------------------------------------------------------------------------------------------------
-- Storage.
CREATE TABLE private.demo_visits (
  workspace_id uuid PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  source text NOT NULL DEFAULT 'unknown',
  device text NOT NULL DEFAULT 'unknown' CHECK (device IN ('phone', 'tablet', 'desktop', 'unknown')),
  os text NOT NULL DEFAULT 'unknown',
  browser text NOT NULL DEFAULT 'unknown',
  country text NOT NULL DEFAULT 'unknown',
  network text NOT NULL DEFAULT 'unknown',
  sample_uploads integer NOT NULL DEFAULT 0 CHECK (sample_uploads >= 0),
  own_uploads integer NOT NULL DEFAULT 0 CHECK (own_uploads >= 0),
  parses integer NOT NULL DEFAULT 0 CHECK (parses >= 0),
  index_runs integer NOT NULL DEFAULT 0 CHECK (index_runs >= 0),
  fit_checks integer NOT NULL DEFAULT 0 CHECK (fit_checks >= 0),
  fit_checks_after_index integer NOT NULL DEFAULT 0 CHECK (fit_checks_after_index >= 0),
  quota_refusals integer NOT NULL DEFAULT 0 CHECK (quota_refusals >= 0),
  cap_refusals integer NOT NULL DEFAULT 0 CHECK (cap_refusals >= 0),
  errors integer NOT NULL DEFAULT 0 CHECK (errors >= 0),
  first_fit_check_at timestamptz,
  last_active_at timestamptz
);

CREATE INDEX demo_visits_created_at_idx ON private.demo_visits (created_at DESC);

REVOKE ALL ON private.demo_visits FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON private.demo_visits TO service_role;

ALTER TABLE private.demo_daily_usage
  ADD COLUMN signin_refusals integer NOT NULL DEFAULT 0 CHECK (signin_refusals >= 0);

-- SHA-256 of public/demo/upload-sample.docx, the "Use a sample file" upload. A unit test
-- (app/lib/workspace/demoAnalyticsSql.test.ts) keeps it equal to the file's hash.
CREATE FUNCTION private.demo_upload_sample_sha256()
RETURNS text
LANGUAGE sql IMMUTABLE
SET search_path = pg_catalog AS $$
  SELECT '6c299da1c076093bf67d1b9a1985814ad37b722f33153e0020bd89aaec58129a'::text;
$$;

REVOKE ALL ON FUNCTION private.demo_upload_sample_sha256() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.demo_upload_sample_sha256() TO service_role;

-- One visit detail from the proxy's object: trimmed, cut to a fixed length, `unknown` when missing or empty.
CREATE FUNCTION private.demo_visit_text(p_visit jsonb, p_key text, p_max integer)
RETURNS text
LANGUAGE sql IMMUTABLE
SET search_path = pg_catalog AS $$
  SELECT COALESCE(
    NULLIF(left(btrim(CASE WHEN jsonb_typeof(p_visit -> p_key) = 'string' THEN p_visit ->> p_key END), p_max), ''),
    'unknown'
  );
$$;

REVOKE ALL ON FUNCTION private.demo_visit_text(jsonb, text, integer) FROM PUBLIC;

-- ---------------------------------------------------------------------------------------------------------------
-- Visit record at workspace creation. The argument is defaulted, so a build that calls it without one keeps working.
DROP FUNCTION public.ensure_demo_workspace();

CREATE FUNCTION public.ensure_demo_workspace(p_visit jsonb DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public, pg_catalog AS $$
DECLARE
  caller uuid := auth.uid();
  workspace_row public.workspaces%ROWTYPE;
  visit jsonb := CASE WHEN jsonb_typeof(p_visit) = 'object' THEN p_visit ELSE '{}'::jsonb END;
  visit_device text;
BEGIN
  IF caller IS NULL OR NOT COALESCE((auth.jwt() ->> 'is_anonymous')::boolean, false) THEN
    RAISE EXCEPTION 'Demo workspaces are only for anonymous visitor sessions' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO workspace_row FROM public.workspaces WHERE auth_user_id = caller;
  IF NOT FOUND THEN
    INSERT INTO public.workspaces (kind, auth_user_id, expires_at)
    VALUES ('demo', caller, now() + make_interval(hours => private.demo_limit('ttl_hours')))
    ON CONFLICT (auth_user_id) DO NOTHING
    RETURNING * INTO workspace_row;

    IF FOUND THEN
      -- Only the call that created the workspace writes its visit, so later requests cannot change the source.
      visit_device := lower(private.demo_visit_text(visit, 'device', 16));
      INSERT INTO private.demo_visits (workspace_id, created_at, source, device, os, browser, country, network)
      VALUES (
        workspace_row.id,
        workspace_row.created_at,
        lower(private.demo_visit_text(visit, 'source', 100)),
        CASE WHEN visit_device IN ('phone', 'tablet', 'desktop') THEN visit_device ELSE 'unknown' END,
        private.demo_visit_text(visit, 'os', 32),
        private.demo_visit_text(visit, 'browser', 32),
        private.demo_visit_text(visit, 'country', 16),
        private.demo_visit_text(visit, 'network', 120)
      )
      ON CONFLICT (workspace_id) DO NOTHING;
    ELSE
      SELECT * INTO workspace_row FROM public.workspaces WHERE auth_user_id = caller;
    END IF;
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

REVOKE ALL ON FUNCTION public.ensure_demo_workspace(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ensure_demo_workspace(jsonb) TO authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- Progress, quota refusals and cap refusals, counted where the quota is enforced. Results are unchanged.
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

-- ---------------------------------------------------------------------------------------------------------------
-- Uploads. Seeding inserts the sample profile before the workspace is marked seeded, so it never counts.
CREATE FUNCTION private.count_demo_upload()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_catalog AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.workspaces w
    WHERE w.id = NEW.workspace_id AND w.kind = 'demo' AND w.seeded_at IS NOT NULL
  ) THEN
    IF NEW.original_byte_sha256 = private.demo_upload_sample_sha256() THEN
      UPDATE private.demo_visits
      SET sample_uploads = sample_uploads + 1, last_active_at = now()
      WHERE workspace_id = NEW.workspace_id;
    ELSE
      UPDATE private.demo_visits
      SET own_uploads = own_uploads + 1, last_active_at = now()
      WHERE workspace_id = NEW.workspace_id;
    END IF;
  END IF;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION private.count_demo_upload() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.count_demo_upload() TO authenticated, service_role;

CREATE TRIGGER c_count_demo_upload AFTER INSERT ON public.experience_sources
  FOR EACH ROW EXECUTE FUNCTION private.count_demo_upload();

-- ---------------------------------------------------------------------------------------------------------------
-- Server errors in a visitor's steps, for the caller's own workspace only.
CREATE FUNCTION public.record_demo_error(p_step text)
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

REVOKE ALL ON FUNCTION public.record_demo_error(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_demo_error(text) TO authenticated;

-- Refused anonymous sign-ins, per UTC day, capped so that abuse can only inflate a number.
CREATE FUNCTION public.record_demo_signin_refused()
RETURNS void
LANGUAGE sql VOLATILE SECURITY DEFINER
SET search_path = public, pg_catalog AS $$
  INSERT INTO private.demo_daily_usage AS d (day, signin_refusals)
  VALUES ((now() AT TIME ZONE 'UTC')::date, 1)
  ON CONFLICT (day) DO UPDATE SET signin_refusals = LEAST(d.signin_refusals + 1, 10000);
$$;

REVOKE ALL ON FUNCTION public.record_demo_signin_refused() FROM PUBLIC, authenticated;
GRANT EXECUTE ON FUNCTION public.record_demo_signin_refused() TO anon;

-- ---------------------------------------------------------------------------------------------------------------
-- The owner's activity page: one JSON object. Test visits (source starting with `test`) are left out of everything
-- except `latest`, where they are marked.
CREATE FUNCTION public.read_demo_activity(p_days integer, p_daily_cap integer, p_storage_limit_bytes bigint)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public, pg_catalog AS $$
DECLARE
  since timestamptz;
  since_day date;
  today date := (now() AT TIME ZONE 'UTC')::date;
  result jsonb;
BEGIN
  IF p_days IS NULL OR p_days < 1 OR p_days > 366 THEN
    RAISE EXCEPTION 'The activity range must be 1 to 366 days' USING ERRCODE = '22023';
  END IF;
  since := now() - make_interval(days => p_days);
  since_day := today - (p_days - 1);

  WITH visits AS (
    SELECT v.*,
      (v.source LIKE 'test%') AS is_test,
      CASE
        WHEN v.fit_checks_after_index > 0 THEN 'fit_check_after_index'
        WHEN v.index_runs > 0 THEN 'indexed'
        WHEN v.parses > 0 THEN 'parsed'
        WHEN v.sample_uploads + v.own_uploads > 0 THEN 'uploaded'
        WHEN v.fit_checks > 0 THEN 'fit_check'
        ELSE 'opened'
      END AS furthest_step
    FROM private.demo_visits v
    WHERE v.created_at > since
  ),
  counted AS (SELECT * FROM visits WHERE NOT is_test),
  refusals AS (
    SELECT COALESCE(sum(d.signin_refusals), 0)::bigint AS signin_refusals
    FROM private.demo_daily_usage d
    WHERE d.day >= since_day
  )
  SELECT jsonb_build_object(
    'days', p_days,
    'totals', (
      SELECT jsonb_build_object(
        'visitors', count(*),
        'fit_check_visitors', count(*) FILTER (WHERE fit_checks > 0),
        'own_file_visitors', count(*) FILTER (WHERE own_uploads > 0),
        'signin_refusals', (SELECT signin_refusals FROM refusals)
      )
      FROM counted
    ),
    'sources', COALESCE((
      SELECT jsonb_agg(s ORDER BY s.visitors DESC, s.latest_visit DESC)
      FROM (
        SELECT source,
          count(*) AS visitors,
          count(*) FILTER (WHERE fit_checks > 0) AS fit_check_visitors,
          count(*) FILTER (WHERE own_uploads > 0) AS own_file_visitors,
          max(created_at) AS latest_visit
        FROM counted
        GROUP BY source
      ) s
    ), '[]'::jsonb),
    'funnel', (
      SELECT jsonb_build_object(
        'opened', count(*),
        'fit_check', count(*) FILTER (WHERE fit_checks > 0),
        'uploaded', count(*) FILTER (WHERE sample_uploads + own_uploads > 0),
        'indexed', count(*) FILTER (WHERE index_runs > 0),
        'fit_check_after_index', count(*) FILTER (WHERE fit_checks_after_index > 0)
      )
      FROM counted
    ),
    'health', (
      SELECT jsonb_build_object(
        'signin_refusals', (SELECT signin_refusals FROM refusals),
        'quota_refusals', COALESCE(sum(quota_refusals), 0),
        'cap_refusals', COALESCE(sum(cap_refusals), 0),
        'errors', COALESCE(sum(errors), 0),
        'model_calls_today', COALESCE((SELECT d.model_requests FROM private.demo_daily_usage d WHERE d.day = today), 0),
        'daily_cap', p_daily_cap,
        'storage_used_bytes', (
          SELECT COALESCE(sum((o.metadata ->> 'size')::bigint), 0)
          FROM storage.objects o
          JOIN public.workspaces w ON w.kind = 'demo' AND o.name LIKE w.id::text || '/%'
          WHERE o.bucket_id = 'experience-sources'
        ),
        'storage_limit_bytes', p_storage_limit_bytes
      )
      FROM counted
    ),
    'latest', COALESCE((
      SELECT jsonb_agg(l ORDER BY l.created_at DESC)
      FROM (
        SELECT created_at, source, device, os, browser, country, network, furthest_step, is_test
        FROM visits
        ORDER BY created_at DESC
        LIMIT 20
      ) l
    ), '[]'::jsonb)
  )
    INTO result;

  RETURN result;
END;
$$;

REVOKE ALL ON FUNCTION public.read_demo_activity(integer, integer, bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.read_demo_activity(integer, integer, bigint) TO service_role;

-- Retention, run by the hourly cleanup job.
CREATE FUNCTION public.prune_demo_analytics(p_days integer DEFAULT 365)
RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public, pg_catalog AS $$
DECLARE
  removed_visits integer;
  removed_days integer;
BEGIN
  IF p_days IS NULL OR p_days < 1 THEN
    RAISE EXCEPTION 'The retention period must be at least one day' USING ERRCODE = '22023';
  END IF;
  DELETE FROM private.demo_visits WHERE created_at < now() - make_interval(days => p_days);
  GET DIAGNOSTICS removed_visits = ROW_COUNT;
  DELETE FROM private.demo_daily_usage WHERE day < (now() AT TIME ZONE 'UTC')::date - p_days;
  GET DIAGNOSTICS removed_days = ROW_COUNT;
  RETURN jsonb_build_object('visits', removed_visits, 'days', removed_days);
END;
$$;

REVOKE ALL ON FUNCTION public.prune_demo_analytics(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prune_demo_analytics(integer) TO service_role;

COMMIT;
