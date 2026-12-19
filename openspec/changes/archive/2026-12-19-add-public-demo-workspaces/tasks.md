# Tasks

## 1. Branch and evaluation baseline

- [x] 1.1 Cut branch `add-public-demo-workspaces` from `main` and verify `git branch --show-current` prints it
- [x] 1.2 Before any code change, run the live JD-fit baseline on `main` with `npm run eval:rag:live -- --repeat 3 --decision` and verify the run directory is written with status complete and seeded `rag-eval__` sources torn down

## 2. Database: workspaces and scoped schema

- [x] 2.1 Write the migration's schema part (create `workspaces`, insert the owner `…0001` and template `…0002` rows, add `workspace_id` to all seven tables, backfill to the owner, set `NOT NULL`, add the `UNIQUE (id, workspace_id)` and composite foreign keys, rebuild the live-sha256 and storage-path unique indexes per workspace, cascade from `workspaces`) and verify that `supabase/checks/experience_registry.sql` still passes after it is applied to the remote project
- [x] 2.2 Add `current_workspace_id()`, the RLS policies on all seven tables, the `storage.objects` policies for `<workspace_id>/` prefixes and the `authenticated` grants (none to `anon`), and verify with a SQL check that runs under two sets of `authenticated` JWT claims inside a rolled-back transaction: each sees only its own rows, unfiltered selects included, and an expired workspace sees none
- [x] 2.3 Drop and recreate every experience function with `p_workspace_id`: reserve and reconcile storage (with the live-source limit in demo workspaces), acquire and complete execution, update draft, approve, create draft from approved, stage embeddings, publish, delete, vector and hybrid approved search, and read passages. Each asserts `p_workspace_id = current_workspace_id()` for `authenticated` and filters every statement. Verify the existing checks (`experience_index_fencing`, `experience_retry_*`, `approved_experience_hybrid_search`) pass with the owner workspace id
- [x] 2.4 Add `ensure_demo_workspace()`, `mark_demo_workspace_seeded()`, `read_demo_template()`, `read_demo_template_embeddings()`, `consume_demo_quota(p_kind, p_workspace_limit, p_global_cap)`, `delete_workspace(p_id)`, `list_expired_workspaces()`, `list_workspace_storage_objects(p_id)`, `create_eval_workspace()`, and the `demo_usage` and `demo_daily_usage` tables. Verify with SQL checks: ensure is idempotent and reports `expired` after expiry, the template reads refuse callers without a demo workspace, quota refusal names the workspace or global limit, and delete removes only the target workspace's rows
- [x] 2.5 Write `supabase/checks/workspace_isolation.sql`, which seeds two workspaces with similar evidence and asserts that every table and every function (approved searches included) returns only the caller's rows, under both `authenticated` claims and `service_role` with explicit ids. Verify it passes on the remote project and fails if one function's filter is removed
- [x] 2.6 Write `supabase/rollback/public_demo_workspaces.sql`, which restores the previous function signatures and drops the policies, new functions, usage tables and columns after deleting non-owner rows. Verify it parses inside a transaction that is then rolled back

## 3. Server: workspace context and scoped service layer

- [x] 3.1 Add `app/lib/workspace/` with the workspace constants, the `RequestWorkspaceContext` type and `resolveWorkspaceContext(request)` (owner: service-role client and owner id; demo: `@supabase/ssr` client from the publishable key and cookies, with the id from the proxy headers). Add `@supabase/ssr`. Verify with unit tests that a client-supplied workspace id in the body, query or headers is ignored, and that demo mode fails closed without proxy headers
- [x] 3.2 Replace the optional `client` argument with the context throughout `apiService.ts`, `sourceStorage.ts` (prefix new paths with `<workspace_id>/`), `draftPersistence.ts`, `embeddingPreparation.ts`, `extractionSnapshot.ts` and `approvedSearch.ts`. Add `.eq('workspace_id', …)` to every direct query and `p_workspace_id` to every RPC. Verify `npm run test:experience` passes, with new tests that every RPC call carries the workspace id
- [x] 3.3 Add a static test that fails when any `.from('<experience or evidence table>')` call under `app/lib` has no `workspace_id` condition, and verify it catches a deliberately unfiltered query
- [x] 3.4 Resolve the context in every route under `app/api/experiences/**` and in `app/api/jd-fit`, and pass it through `app/lib/jdFit/retrieval.ts` and `evaluate.ts`. Map another workspace's ids to the existing not-found response. Verify `npm run test:experience` and `npm run test:jd-fit` pass, with tests that a JD-fit body containing `workspaceId` is rejected as an unsupported field
- [x] 3.5 Run the evaluation harness in an `eval` workspace: `seed` creates it with a 24-hour expiry and records it in the manifest, the ingestion port and live runs use its context, and `teardown` deletes it. Verify `npm run test:rag-eval` and `npm run eval:rag` pass

## 4. Demo mode: session, seeding, quotas, cleanup

- [x] 4.1 Add the fictional sample documents (`seeded-profile.docx`, `upload-sample.docx`, with different experiences) and `npm run demo:template` (`app/lib/workspace/cli/buildDemoTemplate.ts`), which runs the real pipeline into the template workspace with the service role. Verify by running it against the remote project and confirming that a template-context hybrid search returns its passages
- [x] 4.2 Write `proxy.ts` (read the Next 16 proxy docs first). In demo mode only, it verifies or creates the anonymous session, calls `ensure_demo_workspace`, seeds the workspace on `created` by replaying the pipeline with the template's results (design D4), renews the session on `expired` with the one-time notice cookie, and sets the workspace headers after stripping any incoming copies. The matcher excludes static assets. Verify with unit tests for the created, active, expired, tampered-cookie and owner-mode (no-op) paths
- [x] 4.3 Add the demo quota module: call `consume_demo_quota` before parse, index and fit check in demo mode, apply the 2 MB demo upload limit, and return 429 `demo-quota-reached` or `demo-capacity-reached`. Read limits from the environment with the design defaults. Verify with tests that a refusal happens before any Gemini call and that owner mode never calls the quota function
- [x] 4.4 Add the cleanup entry point copied into the image (plain ESM, service role). For each expired workspace it removes storage objects under the prefix, calls `delete_workspace` and deletes the anonymous auth user, idempotently. Verify by expiring a test workspace on the remote project, running the entry point twice, and confirming no rows, objects or auth user remain and the second run is a no-op

## 5. Demo UI

- [x] 5.1 In demo mode only, render from proxy headers in the root layout: the demo banner with expiry, the one-time expired notice, and "Demo visitor" in the account menu. Verify owner mode renders none of it through a browser test
- [x] 5.2 Add the upload notice and the "Use a sample file" button that uploads `upload-sample.docx` through the normal upload path. Show inline messages for `demo-quota-reached` and `demo-capacity-reached` on upload, parse, index and fit check. Verify with browser test cases in `scripts/test-browser.mjs` and `npm run test:browser` green
- [x] 5.3 Walk through the demo locally (`PUBLIC_DEMO=true npm run dev` with main's `.env.local` and the publishable key) in the browser pane, from a fresh visit: seeded fit check with citations, use the sample file, review, approve, index, fit check citing both, delete, and a second browser profile that cannot see the first's sources. Record the steps and screenshots for the summary
- [x] 5.4 Walk through owner mode locally (`npm run dev` without `PUBLIC_DEMO`) and verify the existing experiences, review and fit check behave as before, with no demo UI

## 6. Hosting

- [x] 6.1 Extend the CI `deploy` job: after the existing owner deploy, deploy `jd-fit-check-demo` (public through the invoker check the owner turns off once at creation, `PUBLIC_DEMO=true`, `SUPABASE_PUBLISHABLE_KEY`, Gemini secret only, `jd-fit-demo-runtime`, `--max-instances 1`, timeout 600) and `gcloud run jobs deploy jd-fit-demo-cleanup` (`jd-fit-cleanup-runtime`, service-role secret, cleanup command), all from the one image. Extend the `image` job to check the cleanup entry point exists in the image. Verify CI passes on the pull request
- [x] 6.2 Document the one-time setup in the hosting docs: the two runtime service accounts and their secret access (the demo account without the service-role secret), the hourly Scheduler trigger with only the scheduler account allowed to run the job, enabling anonymous sign-ins in Supabase, the template build, and the kill switch (`DEMO_DAILY_CAP=0`). Verify each `gcloud` command in the doc against the project with `--help` or a dry describe
- [x] 6.3 Add a "Try the demo" link and a short description of workspace isolation to `README.md`, and verify the link target is the demo service URL

## 7. Evaluation and records

- [x] 7.1 With the migration applied, run the candidate with `npm run eval:rag:live -- --repeat 3 --decision` and verify it completes with its `eval` workspace torn down
- [x] 7.2 Compare the baseline and candidate with `npm run eval:compare` and verify the design's decision rule holds (label agreement within 0.05, citation validity and unsupported claims no worse than the baseline's worst repeat, all anchors reach the judge). Fix any workspace-filter bug before going on
- [x] 7.3 Copy the two synthetic runs and the comparison to `docs/evals/` with rows in `docs/evals/README.md`, and add a "Workspace Isolation Decision Record" to `app/lib/experience/README.md`. Verify the links resolve

## 8. Integration

- [x] 8.1 Run `npm run test:experience`, `test:jd-fit`, `test:rag-eval`, `test:pipeline-explainer`, `eval:rag`, `lint`, `npx tsc --noEmit`, `npm run build`, `npm run test:browser` and `openspec validate --all --no-interactive`, and verify all pass
- [x] 8.2 After the pre-merge setup (migration, SQL checks, anonymous sign-ins, template, GCP accounts and Scheduler), merge and verify on the hosted services: the owner URL still requires IAP and shows the owner's data, the demo URL opens a seeded workspace without sign-in, a demo request for an owner source id returns not-found, and a manual run of the cleanup job succeeds

## Workflow follow-up

- Archive the change once implementation is merged-ready: the archive commit is the last commit on the branch, then rebase-merge after both CI checks are green, and delete the branch and any worktree.
- Tune the quota defaults from the first weeks of real usage.
