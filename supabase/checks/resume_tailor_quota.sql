-- Run after 20261225120000_resume_tailor_quota.sql. Everything runs inside one transaction that is rolled back.
-- As a demo visitor it checks that:
--   * resume_tailor is admitted up to the limit, then refused, and refused at the daily cap;
--   * only admitted runs are counted on the visit, and refusals are counted as refusals;
--   * every earlier kind and error step still works, interview_turn and unknown kinds are still refused;
--   * a session without a demo workspace is refused, and the visitor cannot read the counts.
-- Run as a privileged role (the SQL editor or the Supabase MCP); the script switches roles itself.
BEGIN;
SET LOCAL search_path = public, extensions;

INSERT INTO public.workspaces (id, kind, auth_user_id, expires_at, seeded_at) VALUES
  ('a0000000-0000-4000-8000-00000000000a', 'demo', 'a0000000-0000-4000-8000-0000000000a1', now() + interval '1 hour', now());
INSERT INTO private.demo_visits (workspace_id, source) VALUES ('a0000000-0000-4000-8000-00000000000a', 'test-check')
ON CONFLICT (workspace_id) DO NOTHING;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-0000000000a1', true);
SELECT set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-0000000000a1","role":"authenticated","is_anonymous":true}', true);

DO $$
DECLARE
  outcome jsonb;
  item text;
BEGIN
  FOR i IN 1..2 LOOP
    outcome := public.consume_demo_quota('resume_tailor', 2, 1000000);
    IF outcome <> jsonb_build_object('allowed', true, 'kind', 'resume_tailor', 'used', i) THEN
      RAISE EXCEPTION 'Tailoring run % was not admitted: %', i, outcome;
    END IF;
  END LOOP;
  outcome := public.consume_demo_quota('resume_tailor', 2, 1000000);
  IF outcome <> '{"allowed": false, "limit": "workspace", "kind": "resume_tailor"}'::jsonb THEN
    RAISE EXCEPTION 'The run over the limit was not refused: %', outcome;
  END IF;
  outcome := public.consume_demo_quota('resume_tailor', 9, 0);
  IF outcome <> '{"allowed": false, "limit": "global", "kind": "resume_tailor"}'::jsonb THEN
    RAISE EXCEPTION 'The run over the daily cap was not refused: %', outcome;
  END IF;

  FOREACH item IN ARRAY ARRAY['parse', 'index', 'fit_check', 'interview'] LOOP
    outcome := public.consume_demo_quota(item, 1, 1000000);
    IF (outcome ->> 'allowed')::boolean IS NOT TRUE THEN RAISE EXCEPTION 'Kind % stopped working: %', item, outcome; END IF;
  END LOOP;
  FOREACH item IN ARRAY ARRAY['interview_turn', 'everything'] LOOP
    BEGIN
      PERFORM public.consume_demo_quota(item, 1000, 1000000);
      RAISE EXCEPTION 'Kind % was accepted', item;
    EXCEPTION WHEN invalid_parameter_value THEN NULL;
    END;
  END LOOP;

  FOREACH item IN ARRAY ARRAY['upload', 'extract', 'parse', 'index', 'fit_check', 'interview', 'resume_tailor'] LOOP
    PERFORM public.record_demo_error(item);
  END LOOP;
  BEGIN
    PERFORM public.record_demo_error('everything');
    RAISE EXCEPTION 'An unknown error step was accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL;
  END;

  BEGIN
    PERFORM tailoring_runs FROM private.demo_visits;
    RAISE EXCEPTION 'A visitor read private.demo_visits';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END;
$$;

-- A session without a demo workspace.
SELECT set_config('request.jwt.claim.sub', 'c0000000-0000-4000-8000-0000000000c1', true);
SELECT set_config('request.jwt.claims', '{"sub":"c0000000-0000-4000-8000-0000000000c1","role":"authenticated","is_anonymous":true}', true);
DO $$
BEGIN
  PERFORM public.consume_demo_quota('resume_tailor', 3, 1000000);
  RAISE EXCEPTION 'A session without a workspace was admitted';
EXCEPTION WHEN insufficient_privilege THEN NULL;
END;
$$;

RESET ROLE;
DO $$
DECLARE
  visit private.demo_visits%ROWTYPE;
BEGIN
  SELECT * INTO visit FROM private.demo_visits WHERE workspace_id = 'a0000000-0000-4000-8000-00000000000a';
  IF (visit.tailoring_runs, visit.quota_refusals, visit.cap_refusals, visit.errors, visit.parses, visit.index_runs, visit.fit_checks)
    IS DISTINCT FROM (2, 1, 1, 7, 1, 1, 1) THEN
    RAISE EXCEPTION 'The visit was counted wrongly: %', to_jsonb(visit);
  END IF;
END;
$$;

SELECT 'resume_tailor quota checks passed' AS result;
ROLLBACK;
