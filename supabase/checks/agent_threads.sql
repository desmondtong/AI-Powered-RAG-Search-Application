-- Run after 20261223150000_agent_threads.sql. Read-only: everything runs inside one transaction that is rolled back.
-- It checks saved conversations as two demo visitors, the owner service and the cleanup job would use them:
--   * a visitor reads only their own rows, even unfiltered, cannot write a table directly, cannot name another
--     workspace, and gets the same answer for another workspace's thread as for an unknown one;
--   * a reply counts once: repeated, stale and simultaneous replies, and recovery after a lost instance;
--   * state is written only under a live lease, only the latest is kept, and writes come back in LangGraph's order;
--   * demo model turns are limited per interview and per workspace, need an admitted interview, survive deletion, and
--     leave the conversation completable;
--   * expiry, deletion, pruning and workspace removal take everything of that thread or workspace and nothing else.
-- Run as a privileged role (the SQL editor or the Supabase MCP); the script switches roles itself.
BEGIN;
SET LOCAL search_path = public, extensions;

INSERT INTO public.workspaces (id, kind, auth_user_id, expires_at, seeded_at) VALUES
  ('a0000000-0000-4000-8000-00000000000a', 'demo', 'a0000000-0000-4000-8000-0000000000a1', now() + interval '1 hour', now()),
  ('b0000000-0000-4000-8000-00000000000b', 'demo', 'b0000000-0000-4000-8000-0000000000b1', now() + interval '1 hour', now());

-- What a test needs to remember across role switches.
CREATE TEMP TABLE agent_check (name text PRIMARY KEY, value text) ON COMMIT DROP;
GRANT ALL ON agent_check TO authenticated, service_role;

-- Workspace B has one waiting thread with saved state, made by the service role.
SET LOCAL ROLE service_role;
DO $$
DECLARE
  b constant uuid := 'b0000000-0000-4000-8000-00000000000b';
  thread uuid;
  begun jsonb;
BEGIN
  thread := (public.create_agent_thread(b, 'gap-interview', 'b-1', 'B', 1, '{"n":0}', false, 3600) -> 'thread' ->> 'id')::uuid;
  begun := public.begin_agent_turn(b, thread, NULL, NULL, false, 60);
  IF begun ->> 'outcome' <> 'recovered' OR begun -> 'thread' -> 'pending_input' <> '{"n":0}'::jsonb THEN
    RAISE EXCEPTION 'The start input was not handed out: %', begun;
  END IF;
  PERFORM public.save_agent_checkpoint(b, thread, (begun ->> 'lease_token')::uuid, 'c1', '{"id":"c1"}', '{}');
  PERFORM public.save_agent_writes(b, thread, (begun ->> 'lease_token')::uuid, 'c1', 't', 'p', '[{"idx":0,"channel":"x","value":1}]');
  PERFORM public.complete_agent_turn(b, thread, (begun ->> 'lease_token')::uuid, 'waiting', '{"id":"q1"}', NULL, 3600);
  INSERT INTO agent_check VALUES ('b_thread', thread::text);
END;
$$;

-- Visitor A.
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-0000000000a1', true);
SELECT set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-0000000000a1","role":"authenticated","is_anonymous":true}', true);

DO $$
DECLARE
  a constant uuid := 'a0000000-0000-4000-8000-00000000000a';
  b constant uuid := 'b0000000-0000-4000-8000-00000000000b';
  b_thread uuid := (SELECT value FROM agent_check WHERE name = 'b_thread')::uuid;
  thread uuid;
  other uuid;
  lease uuid;
  old_lease uuid;
  outcome jsonb;
  counted bigint;
  i integer;
  target text;
BEGIN
  -- Another workspace: unfiltered reads are empty, its id is refused, its thread is unknown.
  SELECT (SELECT count(*) FROM public.agent_threads) + (SELECT count(*) FROM public.agent_checkpoints)
    + (SELECT count(*) FROM public.agent_checkpoint_writes) INTO counted;
  IF counted <> 0 THEN RAISE EXCEPTION 'Another workspace''s conversation leaked: %', counted; END IF;
  FOR i IN 1..10 LOOP
    BEGIN
      CASE i
        WHEN 1 THEN PERFORM public.create_agent_thread(b, 'gap-interview', 'x', '', 1, '{}', false, 3600);
        WHEN 2 THEN PERFORM public.begin_agent_turn(b, b_thread, 'q1', '{}', false, 60);
        WHEN 3 THEN PERFORM public.save_agent_checkpoint(b, b_thread, gen_random_uuid(), 'c', '{}', '{}');
        WHEN 4 THEN PERFORM public.save_agent_writes(b, b_thread, gen_random_uuid(), 'c', 't', '', '[]');
        WHEN 5 THEN PERFORM public.complete_agent_turn(b, b_thread, gen_random_uuid(), 'finished', NULL, NULL, 3600);
        WHEN 6 THEN PERFORM public.release_agent_turn(b, b_thread, gen_random_uuid());
        WHEN 7 THEN PERFORM public.delete_agent_thread(b, b_thread);
        WHEN 8 THEN PERFORM public.read_agent_thread(b, b_thread);
        WHEN 9 THEN PERFORM public.list_agent_threads(b, 'gap-interview');
        WHEN 10 THEN PERFORM public.load_agent_checkpoint(b, b_thread);
      END CASE;
      RAISE EXCEPTION 'Visitor A named workspace B in call %', i;
    EXCEPTION WHEN insufficient_privilege THEN
      NULL;
    END;
  END LOOP;
  IF public.read_agent_thread(a, b_thread) IS NOT NULL OR public.load_agent_checkpoint(a, b_thread) IS NOT NULL
    OR public.delete_agent_thread(a, b_thread) OR public.delete_agent_thread(a, gen_random_uuid())
    OR public.begin_agent_turn(a, b_thread, 'q1', '{}', false, 60) <> public.begin_agent_turn(a, gen_random_uuid(), 'q1', '{}', false, 60) THEN
    RAISE EXCEPTION 'Another workspace''s thread is not answered like an unknown one';
  END IF;

  -- No interview was admitted, so a thread made by calling the function directly gets no model turn.
  thread := (public.create_agent_thread(a, 'gap-interview', 'a-free', '', 1, '{}', true, 3600) -> 'thread' ->> 'id')::uuid;
  outcome := public.begin_agent_turn(a, thread, NULL, NULL, true, 60);
  IF outcome ->> 'outcome' <> 'recovered' OR (outcome ->> 'model_allowed')::boolean THEN
    RAISE EXCEPTION 'A thread without an admitted interview may use a model: %', outcome;
  END IF;
  PERFORM public.delete_agent_thread(a, thread);

  outcome := public.consume_demo_quota('interview', 3, 1000000);
  IF NOT (outcome ->> 'allowed')::boolean THEN RAISE EXCEPTION 'The first interview was refused: %', outcome; END IF;
  BEGIN
    PERFORM public.consume_demo_quota('interview_turn', 1000, 1000000);
    RAISE EXCEPTION 'Turns can be consumed from outside';
  EXCEPTION WHEN invalid_parameter_value THEN NULL;
  END;
  PERFORM public.record_demo_error('interview');

  -- Creation is idempotent by caller reference and never outlives the workspace.
  outcome := public.create_agent_thread(a, 'gap-interview', 'a-1', 'A', 1, '{"n":0}', true, 86400);
  thread := (outcome -> 'thread' ->> 'id')::uuid;
  IF NOT (outcome ->> 'created')::boolean OR outcome -> 'thread' ->> 'status' <> 'running' OR outcome -> 'thread' ? 'lease_token'
    OR (outcome -> 'thread' ->> 'expires_at')::timestamptz > now() + interval '1 hour' THEN
    RAISE EXCEPTION 'Creation is wrong: %', outcome;
  END IF;
  outcome := public.create_agent_thread(a, 'gap-interview', 'a-1', 'A', 1, '{"n":9}', true, 86400);
  IF (outcome ->> 'created')::boolean OR outcome -> 'thread' ->> 'id' <> thread::text THEN
    RAISE EXCEPTION 'A repeated start made a second thread: %', outcome;
  END IF;

  -- No direct writes.
  FOREACH target IN ARRAY ARRAY['agent_threads', 'agent_checkpoints', 'agent_checkpoint_writes'] LOOP
    FOR i IN 1..3 LOOP
      BEGIN
        EXECUTE CASE i
          WHEN 1 THEN format('UPDATE public.%I SET workspace_id = workspace_id', target)
          WHEN 2 THEN format('DELETE FROM public.%I', target)
          ELSE format('INSERT INTO public.%I (workspace_id) VALUES (%L)', target, a)
        END;
        RAISE EXCEPTION 'A visitor wrote % directly', target;
      EXCEPTION WHEN insufficient_privilege THEN NULL;
      END;
    END LOOP;
  END LOOP;

  -- First turn, saved state, order of writes, only the latest state.
  outcome := public.begin_agent_turn(a, thread, NULL, NULL, true, 60);
  lease := (outcome ->> 'lease_token')::uuid;
  IF NOT (outcome ->> 'model_allowed')::boolean THEN RAISE EXCEPTION 'The first turn may not use a model: %', outcome; END IF;
  IF public.begin_agent_turn(a, thread, NULL, NULL, true, 60) ->> 'outcome' <> 'busy' THEN
    RAISE EXCEPTION 'A leased thread was leased again';
  END IF;
  PERFORM public.save_agent_checkpoint(a, thread, lease, 'c1', '{"id":"c1","lc":1,"type":"constructor"}', '{"step":0}');
  PERFORM public.save_agent_writes(a, thread, lease, 'c1', 't1', '~pull, b', '[{"idx":0,"channel":"x","value":"b0"},{"idx":1,"channel":"y","value":null}]');
  PERFORM public.save_agent_writes(a, thread, lease, 'c1', 't2', '~pull, Z', '[{"idx":-3,"channel":"__interrupt__","value":"old"}]');
  PERFORM public.save_agent_writes(a, thread, lease, 'c1', 't2', '~pull, Z', '[{"idx":-3,"channel":"__interrupt__","value":"new"}]');
  PERFORM public.save_agent_writes(a, thread, lease, 'c1', 't1', '~pull, b', '[{"idx":0,"channel":"x","value":"changed"}]');
  outcome := public.load_agent_checkpoint(a, thread);
  IF (SELECT string_agg(w ->> 'value', ',' ORDER BY n) FROM jsonb_array_elements(outcome -> 'writes') WITH ORDINALITY AS e(w, n)) <> 'new,b0'
    OR jsonb_array_length(outcome -> 'writes') <> 3 OR outcome -> 'checkpoint' <> '{"id":"c1","lc":1,"type":"constructor"}'::jsonb THEN
    RAISE EXCEPTION 'State does not come back as saved: %', outcome;
  END IF;
  PERFORM public.save_agent_checkpoint(a, thread, lease, 'c2', '{"id":"c2"}', '{"step":1}');
  IF (SELECT count(*) FROM public.agent_checkpoints WHERE thread_id = thread) <> 1
    OR EXISTS (SELECT 1 FROM public.agent_checkpoint_writes WHERE thread_id = thread) THEN
    RAISE EXCEPTION 'Superseded state was kept';
  END IF;
  BEGIN
    PERFORM public.save_agent_writes(a, thread, lease, 'c1', 't1', '', '[{"idx":0,"channel":"x","value":1}]');
    RAISE EXCEPTION 'A write to superseded state was accepted';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'agent-checkpoint-superseded' THEN RAISE; END IF;
  END;
  outcome := public.complete_agent_turn(a, thread, lease, 'waiting', '{"id":"q1","type":"question"}', NULL, 3600);
  IF outcome ->> 'status' <> 'waiting' OR (outcome ->> 'turn')::integer <> 1 OR outcome -> 'pending' ->> 'id' <> 'q1' THEN
    RAISE EXCEPTION 'The turn did not end waiting: %', outcome;
  END IF;

  -- One reply counts; a different one at the same moment, a repeat and a stale one do not.
  IF public.begin_agent_turn(a, thread, NULL, NULL, false, 60) ->> 'outcome' <> 'idle' THEN
    RAISE EXCEPTION 'A waiting thread had something to recover';
  END IF;
  outcome := public.begin_agent_turn(a, thread, 'q1', '{"text":"one"}', true, 1);
  old_lease := (outcome ->> 'lease_token')::uuid;
  IF outcome ->> 'outcome' <> 'started' THEN RAISE EXCEPTION 'A reply was not accepted: %', outcome; END IF;
  outcome := public.begin_agent_turn(a, thread, 'q1', '{"text":"two"}', true, 60);
  IF outcome ->> 'outcome' <> 'busy' OR (outcome ->> 'same_input')::boolean THEN RAISE EXCEPTION 'A second reply: %', outcome; END IF;
  outcome := public.begin_agent_turn(a, thread, 'q1', '{"text":"one"}', true, 60);
  IF outcome ->> 'outcome' <> 'busy' OR NOT (outcome ->> 'same_input')::boolean THEN RAISE EXCEPTION 'A repeated reply: %', outcome; END IF;

  -- The instance is lost: the old lease writes nothing, and the accepted reply comes back first.
  PERFORM pg_sleep(1.1);
  FOR i IN 1..3 LOOP
    BEGIN
      CASE i
        WHEN 1 THEN PERFORM public.save_agent_checkpoint(a, thread, old_lease, 'c9', '{}', '{}');
        WHEN 2 THEN PERFORM public.save_agent_writes(a, thread, old_lease, 'c2', 't', '', '[]');
        WHEN 3 THEN PERFORM public.complete_agent_turn(a, thread, old_lease, 'finished', NULL, NULL, 3600);
      END CASE;
      RAISE EXCEPTION 'An expired lease wrote in call %', i;
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM <> 'agent-lease-lost' THEN RAISE; END IF;
    END;
  END LOOP;
  outcome := public.begin_agent_turn(a, thread, 'q1', '{"text":"two"}', true, 60);
  IF outcome ->> 'outcome' <> 'recovered' OR (outcome ->> 'same_input')::boolean OR outcome -> 'thread' -> 'pending_input' ->> 'text' <> 'one' THEN
    RAISE EXCEPTION 'The accepted reply was not recovered first: %', outcome;
  END IF;
  -- A failed step gives the lease back and keeps the reply.
  PERFORM public.release_agent_turn(a, thread, (outcome ->> 'lease_token')::uuid);
  outcome := public.begin_agent_turn(a, thread, NULL, NULL, true, 60);
  IF outcome ->> 'outcome' <> 'recovered' THEN RAISE EXCEPTION 'A released turn cannot continue: %', outcome; END IF;
  PERFORM public.complete_agent_turn(a, thread, (outcome ->> 'lease_token')::uuid, 'waiting', '{"id":"q2"}', NULL, 3600);
  IF public.begin_agent_turn(a, thread, 'q1', '{"text":"one"}', true, 60) ->> 'outcome' <> 'applied'
    OR public.begin_agent_turn(a, thread, 'q1', '{"text":"two"}', true, 60) ->> 'outcome' <> 'stale'
    OR public.begin_agent_turn(a, thread, 'q9', '{"text":"one"}', true, 60) ->> 'outcome' <> 'stale' THEN
    RAISE EXCEPTION 'Old replies are not told apart';
  END IF;

  -- Model turns: 20 per interview (4 used: the start, the reply and its two recoveries). The next reply is still
  -- accepted, without a model, and one that needs none is not counted.
  FOR i IN 2..40 LOOP
    outcome := public.begin_agent_turn(a, thread, 'q' || i, '{"text":"more"}', i <> 3, 60);
    IF outcome ->> 'outcome' <> 'started' THEN RAISE EXCEPTION 'Turn % was refused: %', i, outcome; END IF;
    PERFORM public.complete_agent_turn(a, thread, (outcome ->> 'lease_token')::uuid, 'waiting', jsonb_build_object('id', 'q' || (i + 1)), NULL, 3600);
  END LOOP;
  IF (outcome ->> 'model_allowed')::boolean OR (outcome -> 'thread' ->> 'model_turns')::integer <> 20 THEN
    RAISE EXCEPTION 'The demo turn limit was not enforced: %', outcome;
  END IF;
  outcome := public.begin_agent_turn(a, thread, 'q41', '{"notes":[]}', false, 60);
  outcome := public.complete_agent_turn(a, thread, (outcome ->> 'lease_token')::uuid, 'finished', NULL, '{"saved":true}', 3600);
  IF outcome ->> 'status' <> 'finished' OR outcome -> 'result' <> '{"saved":true}'::jsonb THEN
    RAISE EXCEPTION 'Notes cannot be saved after the turn limit: %', outcome;
  END IF;
  IF public.begin_agent_turn(a, thread, 'q42', '{"text":"late"}', true, 60) ->> 'outcome' <> 'stale' THEN
    RAISE EXCEPTION 'A finished thread took a reply';
  END IF;

  -- Deleting the thread removes its state and gives no turns back.
  IF NOT public.delete_agent_thread(a, thread) THEN RAISE EXCEPTION 'The thread was not deleted'; END IF;
  IF EXISTS (SELECT 1 FROM public.agent_threads) OR EXISTS (SELECT 1 FROM public.agent_checkpoints) THEN
    RAISE EXCEPTION 'Deletion left state behind';
  END IF;
  other := (public.create_agent_thread(a, 'gap-interview', 'a-2', '', 1, '{}', true, 3600) -> 'thread' ->> 'id')::uuid;
  IF (public.begin_agent_turn(a, other, NULL, NULL, true, 60) ->> 'model_allowed')::boolean THEN
    RAISE EXCEPTION 'Deleting an interview gave its turns back';
  END IF;

  -- At most ten threads.
  FOR i IN 3..11 LOOP
    PERFORM public.create_agent_thread(a, 'gap-interview', 'a-' || i, '', 1, '{}', false, 3600);
  END LOOP;
  BEGIN
    PERFORM public.create_agent_thread(a, 'gap-interview', 'a-12', '', 1, '{}', false, 3600);
    RAISE EXCEPTION 'An eleventh thread was accepted';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'agent-thread-limit' THEN RAISE; END IF;
  END;
  IF jsonb_array_length(public.list_agent_threads(a, 'gap-interview')) <> 10 THEN
    RAISE EXCEPTION 'The list is not this workspace''s ten threads';
  END IF;
  BEGIN
    PERFORM public.prune_agent_threads();
    RAISE EXCEPTION 'A visitor ran the cleanup';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  INSERT INTO agent_check VALUES ('a_thread', other::text);
END;
$$;

-- Expiry, pruning and removal, as the services run them. The owner's interview has no model limit here.
RESET ROLE;
UPDATE public.agent_threads SET expires_at = now() - interval '1 second'
WHERE id = (SELECT value FROM agent_check WHERE name = 'a_thread')::uuid;
SET LOCAL ROLE service_role;
DO $$
DECLARE
  a constant uuid := 'a0000000-0000-4000-8000-00000000000a';
  b constant uuid := 'b0000000-0000-4000-8000-00000000000b';
  owner_id constant uuid := '00000000-0000-0000-0000-000000000001';
  a_thread uuid := (SELECT value FROM agent_check WHERE name = 'a_thread')::uuid;
  b_thread uuid := (SELECT value FROM agent_check WHERE name = 'b_thread')::uuid;
  owned jsonb;
  outcome jsonb;
BEGIN
  IF public.read_agent_thread(a, a_thread) IS NOT NULL OR public.load_agent_checkpoint(a, a_thread) IS NOT NULL
    OR public.begin_agent_turn(a, a_thread, NULL, NULL, false, 60) ->> 'outcome' <> 'not-found' THEN
    RAISE EXCEPTION 'An expired thread can still be opened';
  END IF;
  IF public.prune_agent_threads() < 1 THEN RAISE EXCEPTION 'Nothing was pruned'; END IF;
  IF EXISTS (SELECT 1 FROM public.agent_threads WHERE id = a_thread) THEN
    RAISE EXCEPTION 'An expired thread was not pruned';
  END IF;
  IF public.read_agent_thread(b, b_thread) IS NULL THEN RAISE EXCEPTION 'Pruning removed a live thread'; END IF;

  owned := public.create_agent_thread(owner_id, 'gap-interview', 'agent-threads-check', '', 1, '{}', true, 30 * 86400);
  outcome := public.begin_agent_turn(owner_id, (owned -> 'thread' ->> 'id')::uuid, NULL, NULL, true, 60);
  IF NOT (outcome ->> 'model_allowed')::boolean OR (outcome -> 'thread' ->> 'expires_at')::timestamptz < now() + interval '29 days' THEN
    RAISE EXCEPTION 'The owner''s interview is limited like a demo one: %', outcome;
  END IF;

  outcome := public.delete_workspace(a);
  IF (outcome ->> 'threads')::integer <> 9 OR EXISTS (SELECT 1 FROM public.agent_threads WHERE workspace_id = a) THEN
    RAISE EXCEPTION 'Workspace removal left conversations: %', outcome;
  END IF;
  IF public.load_agent_checkpoint(b, b_thread) IS NULL THEN RAISE EXCEPTION 'Removal reached another workspace'; END IF;
END;
$$;

RESET ROLE;
SELECT 'agent thread checks passed' AS result;
ROLLBACK;
