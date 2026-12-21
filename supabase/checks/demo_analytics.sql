-- Run after 20261221090000_demo_analytics.sql. Read-only: everything runs inside one transaction that is rolled back.
-- It checks demo analytics as the demo, the owner service and the cleanup job would use it:
--   * private.demo_visits is closed to visitor and anonymous sessions;
--   * ensure_demo_workspace writes one visit per new workspace, never changes it afterwards, validates the details and
--     still works without an argument;
--   * consume_demo_quota counts progress and refusals on the visit and returns the same results as before;
--   * the upload trigger counts nothing while seeding, then sample and own uploads apart;
--   * record_demo_error counts only on the caller's visit and refuses unknown steps;
--   * record_demo_signin_refused counts per day and stops at 10,000;
--   * read_demo_activity matches a hand count over seeded visits and leaves test visits out of everything but latest;
--   * prune_demo_analytics removes only rows past the cutoff;
--   * the owner-only functions refuse visitor and anonymous sessions.
-- Run as a privileged role (the SQL editor or the Supabase MCP); the script switches roles itself.
BEGIN;
SET LOCAL search_path = public, extensions;

-- ---------------------------------------------------------------------------------------------------------------
-- Visitor sessions cannot read the table or call the owner-only functions.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'da000000-0000-4000-8000-0000000000a1', true);
SELECT set_config('request.jwt.claims', '{"sub":"da000000-0000-4000-8000-0000000000a1","role":"authenticated","is_anonymous":true}', true);
DO $$
BEGIN
  BEGIN
    PERFORM count(*) FROM private.demo_visits;
    RAISE EXCEPTION 'A visitor session read private.demo_visits';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
  BEGIN
    PERFORM public.read_demo_activity(30, 300, 1073741824);
    RAISE EXCEPTION 'A visitor session read the demo activity';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
  BEGIN
    PERFORM public.prune_demo_analytics();
    RAISE EXCEPTION 'A visitor session pruned demo analytics';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
  BEGIN
    PERFORM public.record_demo_signin_refused();
    RAISE EXCEPTION 'A visitor session recorded a refused sign-in';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
END;
$$;

RESET ROLE;
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claim.sub', '', true);
SELECT set_config('request.jwt.claims', '{"role":"anon"}', true);
DO $$
BEGIN
  BEGIN
    PERFORM public.read_demo_activity(30, 300, 1073741824);
    RAISE EXCEPTION 'An anonymous caller read the demo activity';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
  BEGIN
    PERFORM public.prune_demo_analytics();
    RAISE EXCEPTION 'An anonymous caller pruned demo analytics';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
  BEGIN
    PERFORM public.record_demo_error('parse');
    RAISE EXCEPTION 'An anonymous caller recorded a demo error';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
END;
$$;

-- The service role can read the table.
RESET ROLE;
SET LOCAL ROLE service_role;
SELECT count(*) AS existing_visits FROM private.demo_visits;
RESET ROLE;

-- ---------------------------------------------------------------------------------------------------------------
-- Visit record at workspace creation.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'da000000-0000-4000-8000-0000000000a1', true);
SELECT set_config('request.jwt.claims', '{"sub":"da000000-0000-4000-8000-0000000000a1","role":"authenticated","is_anonymous":true}', true);
SELECT public.ensure_demo_workspace(jsonb_build_object(
  'source', '  Grab-SWE ', 'device', 'Phone', 'os', 'iOS', 'browser', 'Safari', 'country', 'SG',
  'network', repeat('n', 200)
));
-- Called again with another source, and without an argument: no second row, no change.
SELECT public.ensure_demo_workspace('{"source":"linkedin.com","device":"desktop"}'::jsonb);
SELECT public.ensure_demo_workspace();
RESET ROLE;
DO $$
DECLARE
  ws uuid := (SELECT id FROM public.workspaces WHERE auth_user_id = 'da000000-0000-4000-8000-0000000000a1');
  visit private.demo_visits%ROWTYPE;
BEGIN
  IF (SELECT count(*) FROM private.demo_visits WHERE workspace_id = ws) <> 1 THEN
    RAISE EXCEPTION 'A new workspace does not have exactly one visit';
  END IF;
  SELECT * INTO visit FROM private.demo_visits WHERE workspace_id = ws;
  IF visit.source <> 'grab-swe' OR visit.device <> 'phone' OR visit.os <> 'iOS' OR visit.browser <> 'Safari'
     OR visit.country <> 'SG' OR length(visit.network) <> 120 THEN
    RAISE EXCEPTION 'The visit was not stored trimmed and validated: %', row_to_json(visit);
  END IF;
  IF visit.created_at IS DISTINCT FROM (SELECT created_at FROM public.workspaces WHERE id = ws) THEN
    RAISE EXCEPTION 'The visit is not stamped with the workspace creation time';
  END IF;
END;
$$;

-- A NULL argument, an invalid object and an unknown device store unknown values; no argument still works.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'da000000-0000-4000-8000-0000000000a2', true);
SELECT set_config('request.jwt.claims', '{"sub":"da000000-0000-4000-8000-0000000000a2","role":"authenticated","is_anonymous":true}', true);
SELECT public.ensure_demo_workspace(NULL);
SELECT set_config('request.jwt.claim.sub', 'da000000-0000-4000-8000-0000000000a3', true);
SELECT set_config('request.jwt.claims', '{"sub":"da000000-0000-4000-8000-0000000000a3","role":"authenticated","is_anonymous":true}', true);
SELECT public.ensure_demo_workspace('"not an object"'::jsonb);
SELECT set_config('request.jwt.claim.sub', 'da000000-0000-4000-8000-0000000000a4', true);
SELECT set_config('request.jwt.claims', '{"sub":"da000000-0000-4000-8000-0000000000a4","role":"authenticated","is_anonymous":true}', true);
SELECT public.ensure_demo_workspace('{"device":"toaster","os":"  ","browser":42}'::jsonb);
SELECT set_config('request.jwt.claim.sub', 'da000000-0000-4000-8000-0000000000a5', true);
SELECT set_config('request.jwt.claims', '{"sub":"da000000-0000-4000-8000-0000000000a5","role":"authenticated","is_anonymous":true}', true);
SELECT public.ensure_demo_workspace();
RESET ROLE;
DO $$
DECLARE
  visit record;
  n integer := 0;
BEGIN
  FOR visit IN
    SELECT v.* FROM private.demo_visits v
    JOIN public.workspaces w ON w.id = v.workspace_id
    WHERE w.auth_user_id IN (
      'da000000-0000-4000-8000-0000000000a2', 'da000000-0000-4000-8000-0000000000a3',
      'da000000-0000-4000-8000-0000000000a4', 'da000000-0000-4000-8000-0000000000a5'
    )
  LOOP
    n := n + 1;
    IF visit.source <> 'unknown' OR visit.device <> 'unknown' OR visit.os <> 'unknown' OR visit.browser <> 'unknown'
       OR visit.country <> 'unknown' OR visit.network <> 'unknown' THEN
      RAISE EXCEPTION 'A missing or invalid visit object did not store unknown values: %', row_to_json(visit);
    END IF;
  END LOOP;
  IF n <> 4 THEN
    RAISE EXCEPTION 'Expected 4 visits with unknown values, found %', n;
  END IF;
END;
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- Uploads, progress, refusals and errors in the first visitor's workspace.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'da000000-0000-4000-8000-0000000000a1', true);
SELECT set_config('request.jwt.claims', '{"sub":"da000000-0000-4000-8000-0000000000a1","role":"authenticated","is_anonymous":true}', true);
DO $$
DECLARE
  ws uuid := public.current_workspace_id();
  outcome jsonb;
BEGIN
  -- Seeding inserts the sample profile before the workspace is marked seeded: it counts nothing.
  PERFORM public.reserve_experience_source(ws, repeat('a', 64), 'seeded-profile.docx', 'docx', 1);
  PERFORM public.mark_demo_workspace_seeded();
  PERFORM public.reserve_experience_source(
    ws, '6c299da1c076093bf67d1b9a1985814ad37b722f33153e0020bd89aaec58129a', 'upload-sample.docx', 'docx', 1
  );
  PERFORM public.reserve_experience_source(ws, repeat('b', 64), 'my-cv.docx', 'docx', 1);

  -- A fit check on the sample profile, then parse, index and a fit check after the index.
  outcome := public.consume_demo_quota('fit_check', 2, 1000000);
  IF outcome <> '{"allowed": true, "kind": "fit_check", "used": 1}'::jsonb THEN
    RAISE EXCEPTION 'An allowed quota call changed its result: %', outcome;
  END IF;
  PERFORM public.consume_demo_quota('parse', 5, 1000000);
  PERFORM public.consume_demo_quota('index', 5, 1000000);
  PERFORM public.consume_demo_quota('fit_check', 2, 1000000);
  -- Over the workspace quota, then over the daily cap.
  outcome := public.consume_demo_quota('fit_check', 2, 1000000);
  IF outcome <> '{"allowed": false, "limit": "workspace", "kind": "fit_check"}'::jsonb THEN
    RAISE EXCEPTION 'A workspace refusal changed its result: %', outcome;
  END IF;
  outcome := public.consume_demo_quota('parse', 5, 0);
  IF outcome <> '{"allowed": false, "limit": "global", "kind": "parse"}'::jsonb THEN
    RAISE EXCEPTION 'A cap refusal changed its result: %', outcome;
  END IF;

  PERFORM public.record_demo_error('parse');
  BEGIN
    PERFORM public.record_demo_error('delete_everything');
    RAISE EXCEPTION 'An unknown step was recorded';
  EXCEPTION WHEN invalid_parameter_value THEN
    NULL;
  END;
END;
$$;

-- A signed-in, non-anonymous session has no workspace and cannot record an error.
SELECT set_config('request.jwt.claim.sub', 'da000000-0000-4000-8000-0000000000a9', true);
SELECT set_config('request.jwt.claims', '{"sub":"da000000-0000-4000-8000-0000000000a9","role":"authenticated","is_anonymous":false}', true);
DO $$
BEGIN
  PERFORM public.record_demo_error('parse');
  RAISE EXCEPTION 'A session without a demo workspace recorded an error';
EXCEPTION WHEN insufficient_privilege THEN
  NULL;
END;
$$;

RESET ROLE;
DO $$
DECLARE
  visit private.demo_visits%ROWTYPE;
  other private.demo_visits%ROWTYPE;
BEGIN
  SELECT v.* INTO visit FROM private.demo_visits v
  JOIN public.workspaces w ON w.id = v.workspace_id
  WHERE w.auth_user_id = 'da000000-0000-4000-8000-0000000000a1';
  IF visit.sample_uploads <> 1 OR visit.own_uploads <> 1 THEN
    RAISE EXCEPTION 'Uploads were miscounted (seeding must count nothing): sample %, own %',
      visit.sample_uploads, visit.own_uploads;
  END IF;
  IF visit.parses <> 1 OR visit.index_runs <> 1 OR visit.fit_checks <> 2 OR visit.fit_checks_after_index <> 1 THEN
    RAISE EXCEPTION 'Progress was miscounted: %', row_to_json(visit);
  END IF;
  IF visit.quota_refusals <> 1 OR visit.cap_refusals <> 1 OR visit.errors <> 1 THEN
    RAISE EXCEPTION 'Refusals or errors were miscounted: %', row_to_json(visit);
  END IF;
  IF visit.first_fit_check_at IS NULL OR visit.last_active_at IS NULL OR visit.last_active_at < visit.first_fit_check_at THEN
    RAISE EXCEPTION 'Activity times were not recorded: %', row_to_json(visit);
  END IF;

  SELECT v.* INTO other FROM private.demo_visits v
  JOIN public.workspaces w ON w.id = v.workspace_id
  WHERE w.auth_user_id = 'da000000-0000-4000-8000-0000000000a2';
  IF other.errors <> 0 OR other.fit_checks <> 0 OR other.last_active_at IS NOT NULL THEN
    RAISE EXCEPTION 'Another visitor''s visit changed: %', row_to_json(other);
  END IF;
END;
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- Refused sign-ins: counted per day by an anonymous caller, capped at 10,000.
INSERT INTO private.demo_daily_usage AS d (day, signin_refusals)
VALUES ((now() AT TIME ZONE 'UTC')::date, 9998)
ON CONFLICT (day) DO UPDATE SET signin_refusals = 9998;
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claim.sub', '', true);
SELECT set_config('request.jwt.claims', '{"role":"anon"}', true);
SELECT public.record_demo_signin_refused();
RESET ROLE;
DO $$
BEGIN
  IF (SELECT signin_refusals FROM private.demo_daily_usage WHERE day = (now() AT TIME ZONE 'UTC')::date) <> 9999 THEN
    RAISE EXCEPTION 'A refused sign-in was not counted';
  END IF;
END;
$$;
SET LOCAL ROLE anon;
SELECT public.record_demo_signin_refused();
SELECT public.record_demo_signin_refused();
SELECT public.record_demo_signin_refused();
RESET ROLE;
DO $$
BEGIN
  IF (SELECT signin_refusals FROM private.demo_daily_usage WHERE day = (now() AT TIME ZONE 'UTC')::date) <> 10000 THEN
    RAISE EXCEPTION 'The refused sign-in count did not stop at 10,000';
  END IF;
END;
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- read_demo_activity over seeded visits. The tables are emptied first (the transaction is rolled back), so every
-- figure below is a hand count of these rows.
DELETE FROM private.demo_visits;
DELETE FROM private.demo_daily_usage;
INSERT INTO private.demo_visits
  (workspace_id, created_at, source, device, os, browser, country, network,
   sample_uploads, own_uploads, parses, index_runs, fit_checks, fit_checks_after_index,
   quota_refusals, cap_refusals, errors)
VALUES
  -- Inside 7 days.
  (gen_random_uuid(), now() - interval '2 days',  'linkedin.com', 'phone',   'iOS',     'Safari', 'SG', 'Singtel', 0, 0, 0, 0, 1, 0, 0, 0, 0),
  (gen_random_uuid(), now() - interval '1 day',   'direct',       'desktop', 'Windows', 'Chrome', 'SG', 'StarHub', 0, 0, 0, 0, 0, 0, 0, 1, 2),
  (gen_random_uuid(), now() - interval '3 days',  'grab-swe',     'desktop', 'macOS',   'Safari', 'MY', 'TM Net',  0, 1, 1, 1, 0, 0, 0, 0, 0),
  (gen_random_uuid(), now() - interval '1 hour',  'test',         'desktop', 'macOS',   'Chrome', 'SG', 'M1',      1, 0, 0, 0, 5, 0, 3, 0, 0),
  -- Inside 30 days.
  (gen_random_uuid(), now() - interval '10 days', 'linkedin.com', 'desktop', 'Windows', 'Edge',   'SG', 'Grab',    1, 1, 1, 1, 1, 1, 1, 0, 0),
  (gen_random_uuid(), now() - interval '12 days', 'test-local',   'desktop', 'macOS',   'Chrome', 'SG', 'M1',      0, 1, 1, 1, 1, 1, 0, 0, 0),
  -- Inside 90 days.
  (gen_random_uuid(), now() - interval '40 days', 'direct',       'tablet',  'iPadOS',  'Safari', 'AU', 'Telstra', 1, 0, 0, 0, 1, 0, 0, 0, 0),
  -- Past the retention period.
  (gen_random_uuid(), now() - interval '400 days', 'old',         'desktop', 'Linux',   'Firefox', 'DE', 'Hetzner', 0, 0, 0, 0, 0, 0, 0, 0, 0);
INSERT INTO private.demo_daily_usage (day, model_requests, signin_refusals) VALUES
  ((now() AT TIME ZONE 'UTC')::date, 12, 2),
  ((now() AT TIME ZONE 'UTC')::date - 5, 40, 1),
  ((now() AT TIME ZONE 'UTC')::date - 20, 0, 4),
  ((now() AT TIME ZONE 'UTC')::date - 400, 7, 9);

SET LOCAL ROLE service_role;
DO $$
DECLARE
  week jsonb := public.read_demo_activity(7, 300, 1073741824);
  month jsonb := public.read_demo_activity(30, 300, 1073741824);
  quarter jsonb := public.read_demo_activity(90, 300, 1073741824);
  latest jsonb;
BEGIN
  -- 7 days: linkedin.com, direct and grab-swe; the test visit is left out.
  IF week -> 'totals' <> '{"visitors": 3, "fit_check_visitors": 1, "own_file_visitors": 1, "signin_refusals": 3}'::jsonb THEN
    RAISE EXCEPTION '7-day totals are wrong: %', week -> 'totals';
  END IF;
  IF week -> 'funnel' <> '{"opened": 3, "fit_check": 1, "uploaded": 1, "indexed": 1, "fit_check_after_index": 0}'::jsonb THEN
    RAISE EXCEPTION '7-day funnel is wrong: %', week -> 'funnel';
  END IF;
  IF (week -> 'health') - 'storage_used_bytes'
     <> '{"signin_refusals": 3, "quota_refusals": 0, "cap_refusals": 1, "errors": 2, "model_calls_today": 12, "daily_cap": 300, "storage_limit_bytes": 1073741824}'::jsonb THEN
    RAISE EXCEPTION '7-day health is wrong: %', week -> 'health';
  END IF;
  IF jsonb_typeof(week -> 'health' -> 'storage_used_bytes') <> 'number' OR (week -> 'health' ->> 'storage_used_bytes')::bigint < 0 THEN
    RAISE EXCEPTION 'Storage used is not a non-negative number: %', week -> 'health';
  END IF;
  IF jsonb_array_length(week -> 'sources') <> 3
     OR EXISTS (SELECT 1 FROM jsonb_array_elements(week -> 'sources') s WHERE s ->> 'source' LIKE 'test%') THEN
    RAISE EXCEPTION '7-day sources are wrong: %', week -> 'sources';
  END IF;
  -- Latest lists the test visit, marked, newest first.
  latest := week -> 'latest';
  IF jsonb_array_length(latest) <> 4 OR latest -> 0 ->> 'source' <> 'test' OR NOT (latest -> 0 ->> 'is_test')::boolean
     OR (latest -> 1 ->> 'is_test')::boolean THEN
    RAISE EXCEPTION '7-day latest visits are wrong: %', latest;
  END IF;
  IF (SELECT l ->> 'furthest_step' FROM jsonb_array_elements(latest) l WHERE l ->> 'source' = 'grab-swe') <> 'indexed'
     OR (SELECT l ->> 'furthest_step' FROM jsonb_array_elements(latest) l WHERE l ->> 'source' = 'direct') <> 'opened'
     OR (SELECT l ->> 'furthest_step' FROM jsonb_array_elements(latest) l WHERE l ->> 'source' = 'linkedin.com') <> 'fit_check' THEN
    RAISE EXCEPTION 'Furthest steps are wrong: %', latest;
  END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(latest) l WHERE l ? 'workspace_id') THEN
    RAISE EXCEPTION 'Latest visits expose workspace ids';
  END IF;

  -- 30 days: adds the second linkedin.com visit; test-local is left out.
  IF month -> 'totals' <> '{"visitors": 4, "fit_check_visitors": 2, "own_file_visitors": 2, "signin_refusals": 7}'::jsonb THEN
    RAISE EXCEPTION '30-day totals are wrong: %', month -> 'totals';
  END IF;
  IF month -> 'funnel' <> '{"opened": 4, "fit_check": 2, "uploaded": 2, "indexed": 2, "fit_check_after_index": 1}'::jsonb THEN
    RAISE EXCEPTION '30-day funnel is wrong: %', month -> 'funnel';
  END IF;
  IF (month -> 'health' ->> 'quota_refusals')::integer <> 1 THEN
    RAISE EXCEPTION '30-day quota refusals are wrong: %', month -> 'health';
  END IF;
  IF month -> 'sources' -> 0 ->> 'source' <> 'linkedin.com'
     OR (month -> 'sources' -> 0 ->> 'visitors')::integer <> 2
     OR (month -> 'sources' -> 0 ->> 'fit_check_visitors')::integer <> 2
     OR (month -> 'sources' -> 0 ->> 'own_file_visitors')::integer <> 1 THEN
    RAISE EXCEPTION '30-day sources are wrong: %', month -> 'sources';
  END IF;
  IF jsonb_array_length(month -> 'latest') <> 6 THEN
    RAISE EXCEPTION '30-day latest visits are wrong: %', month -> 'latest';
  END IF;

  -- 90 days: adds the second direct visit, not the one past retention.
  IF (quarter -> 'totals' ->> 'visitors')::integer <> 5 OR (quarter -> 'funnel' ->> 'uploaded')::integer <> 3 THEN
    RAISE EXCEPTION '90-day figures are wrong: %', quarter;
  END IF;
  IF (SELECT s ->> 'visitors' FROM jsonb_array_elements(quarter -> 'sources') s WHERE s ->> 'source' = 'direct') <> '2' THEN
    RAISE EXCEPTION '90-day direct visits are wrong: %', quarter -> 'sources';
  END IF;

  BEGIN
    PERFORM public.read_demo_activity(0, 300, 1073741824);
    RAISE EXCEPTION 'A zero-day range was accepted';
  EXCEPTION WHEN invalid_parameter_value THEN
    NULL;
  END;
END;
$$;

-- An empty range: zero counts and empty lists.
RESET ROLE;
DELETE FROM private.demo_visits WHERE created_at > now() - interval '7 days';
DELETE FROM private.demo_daily_usage WHERE day > (now() AT TIME ZONE 'UTC')::date - 7;
SET LOCAL ROLE service_role;
DO $$
DECLARE
  week jsonb := public.read_demo_activity(7, 300, 1073741824);
BEGIN
  IF week -> 'totals' <> '{"visitors": 0, "fit_check_visitors": 0, "own_file_visitors": 0, "signin_refusals": 0}'::jsonb
     OR week -> 'sources' <> '[]'::jsonb OR week -> 'latest' <> '[]'::jsonb
     OR (week -> 'health' ->> 'errors')::integer <> 0 OR (week -> 'health' ->> 'model_calls_today')::integer <> 0 THEN
    RAISE EXCEPTION 'An empty range is not reported as empty: %', week;
  END IF;
END;
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- Retention: only rows past the cutoff are removed.
DO $$
DECLARE
  outcome jsonb;
  remaining integer;
BEGIN
  SELECT count(*) INTO remaining FROM private.demo_visits;
  outcome := public.prune_demo_analytics();
  IF outcome <> '{"visits": 1, "days": 1}'::jsonb THEN
    RAISE EXCEPTION 'Pruning removed the wrong rows: %', outcome;
  END IF;
  IF (SELECT count(*) FROM private.demo_visits) <> remaining - 1
     OR EXISTS (SELECT 1 FROM private.demo_visits WHERE source = 'old') THEN
    RAISE EXCEPTION 'Pruning did not remove exactly the visit past retention';
  END IF;
  IF public.prune_demo_analytics() <> '{"visits": 0, "days": 0}'::jsonb THEN
    RAISE EXCEPTION 'A second prune removed rows';
  END IF;
  -- A 30-day cutoff removes the 40-day visit and keeps the 10-day ones.
  IF (public.prune_demo_analytics(30) ->> 'visits')::integer <> 1
     OR NOT EXISTS (SELECT 1 FROM private.demo_visits WHERE created_at < now() - interval '9 days') THEN
    RAISE EXCEPTION 'A 30-day prune removed the wrong visits';
  END IF;
END;
$$;

RESET ROLE;
SELECT 'demo analytics checks passed' AS result;
ROLLBACK;
