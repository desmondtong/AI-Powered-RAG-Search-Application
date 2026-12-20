# Tasks

## 1. Branch

- [ ] 1.1 Confirm the work is on branch `add-demo-analytics`, cut from `main` at `6ebe2b9` or later, and verify `git branch --show-current` prints it

## 2. Database

- [ ] 2.1 Write the migration's storage part: `private.demo_visits` (keyed by `workspace_id`, no foreign key, columns from design D1, revoked from `anon` and `authenticated`, granted to `service_role`), the `signin_refusals` column on `private.demo_daily_usage`, and `private.demo_upload_sample_sha256()`. Verify by applying it to the remote project and selecting from the table as `service_role`, and by checking that an `authenticated` session gets permission denied
- [ ] 2.2 Replace `ensure_demo_workspace()` with `ensure_demo_workspace(p_visit jsonb DEFAULT NULL)`. It inserts the visit row only when it inserts the workspace, trims and validates the values (`device` limited to phone, tablet, desktop or unknown), and stores `unknown` for a missing or invalid object. Verify with a rolled-back SQL check: one row per new workspace, no change when called again with a different source, `unknown` values for a NULL argument, and a call without the argument still works
- [ ] 2.3 Extend `consume_demo_quota` to update the visit row: counts on allowed calls, `fit_checks_after_index` when `index_runs > 0`, `first_fit_check_at` once, `quota_refusals` or `cap_refusals` on refusal, and `last_active_at` always. Verify with a SQL check that runs parse, index, fit check and an over-quota call in a demo workspace and asserts each counter, and that the existing quota results are unchanged
- [ ] 2.4 Add the `AFTER INSERT` trigger on `experience_sources` (demo workspaces with `seeded_at` set only), counting `sample_uploads` when the hash matches `demo_upload_sample_sha256()` and `own_uploads` otherwise. Verify with a SQL check that seeding counts nothing, the sample counts as a sample, and any other hash counts as own
- [ ] 2.5 Add `record_demo_error(p_step)` (granted to `authenticated`, current workspace only, steps limited to upload, extract, parse, index and fit_check) and `record_demo_signin_refused()` (granted to `anon`, today's UTC row, capped at 10,000). Verify with SQL checks that an error lands only on the caller's visit, that an unknown step is rejected, and that the refusal count stops at the cap
- [ ] 2.6 Add `read_demo_activity(p_days, p_daily_cap, p_storage_limit_bytes)` and `prune_demo_analytics(p_days DEFAULT 365)`, granted to `service_role` only. The read returns totals, sources, funnel, health and the latest 20 visits, and leaves test visits out of everything except `latest`. Verify with a SQL check over seeded visits, test ones included, that every figure matches a hand count, that `p_days` filters by `created_at`, that pruning removes only rows past the cutoff, and that `authenticated` and `anon` are refused
- [ ] 2.7 Write `supabase/checks/demo_analytics.sql` from the checks in 2.2–2.6 and `supabase/rollback/demo_analytics.sql`, which restores the previous `ensure_demo_workspace` and `consume_demo_quota` bodies and drops the trigger, new functions, column and table. Verify the check passes on the remote project, `supabase/checks/demo_workspaces.sql` still passes, and the rollback runs inside a transaction that is then rolled back

## 3. Visitor details in the proxy

- [ ] 3.1 Add the user-agent parser (design D5) with unit tests over real strings: iPhone Safari (the one in the request logs), iPad, Android phone and tablet, Windows Chrome and Edge, macOS Safari and Firefox, LinkedIn's in-app browser, and an empty string
- [ ] 3.2 Add source resolution (design D6) with unit tests: a tagged link, an upper-case and malformed `ref`, a `ref` that strips to nothing, LinkedIn web and app referrers, `lnkd.in`, `t.co`, the demo's own host, and no referrer
- [ ] 3.3 Add the IP module: take the client address from the right-hand end of `X-Forwarded-For`, look up country and ASN owner with `mmdb-lib` from `data/geo/` (loaded once, `unknown` when the files are missing or the lookup fails), and never return or log the address. Add `mmdb-lib`. Verify with unit tests over a small test MMDB fixture, a missing-file case, and a malformed header
- [ ] 3.4 In `handleDemoProxy`, build the visit object on a page load allowed to sign in and pass it to `ensure_demo_workspace`. When sign-in fails on such a load, call `record_demo_signin_refused()` with a session-less client, and keep the current fail-closed behavior. Verify with unit tests in `demoProxy.test.ts`: a new workspace gets the visit object, an existing one is called without it, a refused sign-in records once and still forwards without workspace headers, and a bot or API request records nothing

## 4. Errors from the visitor's steps

- [ ] 4.1 Add a demo-only helper that calls `record_demo_error(step)` when a response is 5xx and only logs when recording fails, and use it in the upload, extract, parse, index and fit-check routes. Verify with route tests that a forced server error in demo mode records the right step, a 4xx records nothing, and owner mode never calls it

## 5. Activity page and demo copy

- [ ] 5.1 Add `app/activity/page.tsx`: `notFound()` on the demo service; reads `?days=` (7, 30 or 90, default 30); calls `read_demo_activity` with the service role, `DEMO_DAILY_CAP` (default 300) and `DEMO_STORAGE_LIMIT_BYTES` (default 1 GiB). It renders totals, the source table, the funnel bars, the health figures, the latest visits with test visits marked, the empty state, a `?ref=test` reminder and the DB-IP attribution, with copy in `copy.ts`. Verify with unit tests for range parsing and the demo 404, and a rendering test over sample data and over empty data
- [ ] 5.2 Link the page from the account menu on the owner service only, and verify with a test that the demo account menu has no such link
- [ ] 5.3 Add the usage-stats sentence to `DEMO.banner` and verify the existing demo banner tests, updated for the new text, pass

## 6. Cleanup job and image

- [ ] 6.1 Call `prune_demo_analytics()` at the end of `runCleanup` and include its counts in the result. A prune failure is reported without failing the workspace results. Verify with unit tests of `runCleanup` using the REST client stub
- [ ] 6.2 In the Dockerfile build stage, download the DB-IP Lite country and ASN MMDB files for the current month, falling back to the previous month, into `data/geo/`, copy them to the runtime stage, and continue with a warning if both downloads fail. Update `.dockerignore` if needed. In `.github/workflows/ci.yml`, add an image-job step that reports whether both files are in the image. Verify by reading the CI image job log on the pull request

## 7. Verification

- [ ] 7.1 Run `npm run test:experience`, `npm run test:jd-fit`, `npm run test:rag-eval`, `npm run test:pipeline-explainer`, `npm run lint`, `npx tsc --noEmit`, `npm run build` and `npm run test:browser`, and verify all pass
- [ ] 7.2 Browser walkthrough on local demo mode (`jd-fit-demo` launch config) and local owner mode: open the demo with `?ref=test-local` and run a fit check, then upload the sample and the seeded file as an own file, parse, approve, index and run a fit check. Confirm the visit row's counters in Supabase. Open `/activity` on the owner build and confirm the visit is listed as a test and left out of the totals. Confirm `/activity` returns 404 on the demo build and that the banner shows the stats sentence. Record the steps, results and screenshots
- [ ] 7.3 Remove the local test workspaces with the cleanup script, delete the local test visit rows, and verify only hosted visits remain
- [ ] 7.4 After merge, verify on the hosted services: the main deploy succeeds; opening the demo with `?ref=test-hosted` from a browser creates a visit with the right source, device, country and network (comparing the IP-derived fields with the request log's `remoteIp`); the hosted activity page shows it as a test; and the demo returns 404 for `/activity`

## Workflow follow-up

- Apply the migration to the remote Supabase project before merging, since the deploy expects the new function signatures (they are backward compatible, so old code keeps working).
- Archive the change as the last commit on the branch, then open the pull request, rebase-merge once CI is green, and delete the branch locally and on origin.
