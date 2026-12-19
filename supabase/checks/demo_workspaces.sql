-- Run after 20261219090000_workspace_isolation.sql. Read-only: everything runs inside one transaction that is rolled
-- back. It checks the demo workspace functions as a visitor would call them:
--   * ensure_demo_workspace is only for anonymous sessions, is idempotent, and reports created, then active once
--     seeded, then expired;
--   * the template reads refuse a session without a demo workspace;
--   * consume_demo_quota counts per workspace and per day, and a refusal names the limit it hit;
--   * the database refuses a sixth live source in a demo workspace.
-- Run as a privileged role (the SQL editor or the Supabase MCP); the script switches roles itself.
BEGIN;
SET LOCAL search_path = public, extensions;

-- A signed-in, non-anonymous session gets no demo workspace.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'd0000000-0000-4000-8000-0000000000d9', true);
SELECT set_config('request.jwt.claims', '{"sub":"d0000000-0000-4000-8000-0000000000d9","role":"authenticated","is_anonymous":false}', true);
DO $$
BEGIN
  BEGIN
    PERFORM public.ensure_demo_workspace();
    RAISE EXCEPTION 'A non-anonymous session got a demo workspace';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
  BEGIN
    PERFORM public.read_demo_template_embeddings();
    RAISE EXCEPTION 'A session without a demo workspace read the template';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
  BEGIN
    PERFORM public.consume_demo_quota('parse', 10, 300);
    RAISE EXCEPTION 'A session without a demo workspace consumed quota';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
END;
$$;

-- An anonymous visitor.
SELECT set_config('request.jwt.claim.sub', 'd0000000-0000-4000-8000-0000000000d1', true);
SELECT set_config('request.jwt.claims', '{"sub":"d0000000-0000-4000-8000-0000000000d1","role":"authenticated","is_anonymous":true}', true);
DO $$
DECLARE
  first jsonb;
  second jsonb;
  ws uuid;
  outcome jsonb;
  i integer;
BEGIN
  first := public.ensure_demo_workspace();
  second := public.ensure_demo_workspace();
  ws := (first ->> 'workspace_id')::uuid;
  IF first ->> 'status' <> 'created' OR second ->> 'workspace_id' <> first ->> 'workspace_id' OR second ->> 'status' <> 'created' THEN
    RAISE EXCEPTION 'ensure_demo_workspace is not idempotent: %, %', first, second;
  END IF;
  IF public.current_workspace_id() IS DISTINCT FROM ws THEN
    RAISE EXCEPTION 'The visitor does not map to the new workspace';
  END IF;
  IF (first ->> 'expires_at')::timestamptz NOT BETWEEN now() + interval '47 hours' AND now() + interval '49 hours' THEN
    RAISE EXCEPTION 'A demo workspace does not live 48 hours: %', first ->> 'expires_at';
  END IF;

  PERFORM public.mark_demo_workspace_seeded();
  IF public.ensure_demo_workspace() ->> 'status' <> 'active' THEN
    RAISE EXCEPTION 'A seeded workspace is not reported active';
  END IF;

  -- Per-workspace limit: two allowed, the third refused and named.
  FOR i IN 1..2 LOOP
    outcome := public.consume_demo_quota('fit_check', 2, 1000000);
    IF NOT (outcome ->> 'allowed')::boolean THEN RAISE EXCEPTION 'Quota refused early: %', outcome; END IF;
  END LOOP;
  outcome := public.consume_demo_quota('fit_check', 2, 1000000);
  IF (outcome ->> 'allowed')::boolean OR outcome ->> 'limit' <> 'workspace' THEN
    RAISE EXCEPTION 'The workspace limit was not enforced: %', outcome;
  END IF;
  -- Kinds are counted apart.
  IF NOT (public.consume_demo_quota('parse', 2, 1000000) ->> 'allowed')::boolean THEN
    RAISE EXCEPTION 'A parse was refused because of fit checks';
  END IF;
  -- The global cap wins, and 0 is the kill switch.
  outcome := public.consume_demo_quota('index', 10, 0);
  IF (outcome ->> 'allowed')::boolean OR outcome ->> 'limit' <> 'global' THEN
    RAISE EXCEPTION 'The global cap was not enforced: %', outcome;
  END IF;

  -- The sixth live source is refused by the database.
  FOR i IN 1..5 LOOP
    PERFORM public.reserve_experience_source(ws, repeat(i::text, 64), 'limit-' || i || '.docx', 'docx', 1);
  END LOOP;
  BEGIN
    PERFORM public.reserve_experience_source(ws, repeat('6', 64), 'limit-6.docx', 'docx', 1);
    RAISE EXCEPTION 'A sixth live source was accepted';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'demo-quota-reached:sources' THEN RAISE; END IF;
  END;
  -- New paths sit under the workspace prefix.
  IF EXISTS (SELECT 1 FROM public.experience_sources WHERE left(storage_path, 37) <> ws::text || '/') THEN
    RAISE EXCEPTION 'A demo source was stored outside its workspace prefix';
  END IF;
END;
$$;

-- Expiry: the same visitor's workspace is reported expired and never reused.
RESET ROLE;
UPDATE public.workspaces SET expires_at = now() - interval '1 second'
WHERE auth_user_id = 'd0000000-0000-4000-8000-0000000000d1';
SET LOCAL ROLE authenticated;
DO $$
BEGIN
  IF public.ensure_demo_workspace() ->> 'status' <> 'expired' THEN
    RAISE EXCEPTION 'An expired workspace was not reported expired';
  END IF;
  IF public.current_workspace_id() IS NOT NULL THEN
    RAISE EXCEPTION 'An expired workspace still resolves';
  END IF;
END;
$$;

-- The service role lists it for cleanup.
RESET ROLE;
SET LOCAL ROLE service_role;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.list_expired_workspaces() WHERE auth_user_id = 'd0000000-0000-4000-8000-0000000000d1'
  ) THEN
    RAISE EXCEPTION 'An expired workspace is not listed for cleanup';
  END IF;
END;
$$;

RESET ROLE;
SELECT 'demo workspace checks passed' AS result;
ROLLBACK;
