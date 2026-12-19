# Design

## Context

See proposal.md, "Why". The current state that shapes the approach:

- **One tenant.** None of the seven experience and evidence tables records an owner. RLS is enabled, but no policy exists, `anon`/`authenticated` are revoked, and only `service_role` has grants. Every route reaches Supabase through `getSupabaseAdminClient()` (service role, RLS bypassed). The only access boundary is IAP in front of the single Cloud Run service `jd-fit-check`.
- **Database functions.** All ~15 experience functions (reserve, reconcile, acquire/complete execution, update draft, approve, create draft from approved, stage embeddings, publish, delete, the two approved searches, read passages) are `SECURITY INVOKER` and granted to `service_role` only. A signature change needs `DROP FUNCTION` and a new `CREATE`.
- **Direct table queries.** Besides the functions, `apiService.ts`, `approvedSearch.ts`, `embeddingPreparation.ts`, `extractionSnapshot.ts` and `draftPersistence.ts` query tables directly. Service functions take an optional `client` argument, which the live evaluation harness already uses through `defaultIngestionPort(client)`.
- **Global uniqueness.** `experience_sources_live_byte_sha256_key` and `experience_sources_live_storage_path_key` are unique across the whole table.
- **Next 16.** Middleware is now `proxy.ts` and runs on the Node.js runtime by default. Read `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/proxy.md` before writing it.
- **Remote Supabase only.** There is one remote project and no local database. Migrations, SQL checks and the template build all run against it.

## Goals / Non-Goals

**Goals:**
- Visitors cannot reach each other's or the owner's data, even through a missed filter on the demo path.
- The owner's experience on the owner service is unchanged.
- Demo cost has a hard ceiling that needs no human watching it.
- Retrieval, prompts and models are unchanged. Only the scope of each query changes.

**Non-Goals:**
- Real accounts, sign-up, or turning an anonymous visitor into a permanent user.
- Sharing data between workspaces, or a visitor seeing the owner's experiences.
- CAPTCHA on the demo (see Risks).
- Moving the owner's existing storage objects under a prefix.
- Changing the legacy generic-RAG functions `match_document_chunks` and `insert_project_evidence` beyond adding the column. They stay service-role only.

## Decisions

### D1. A `workspaces` table, with `workspace_id` copied onto every table

`workspaces(id uuid pk, kind text check in ('owner','template','demo','eval'), auth_user_id uuid unique null, created_at, expires_at null)`. The migration inserts two rows with fixed ids: the owner workspace `00000000-0000-0000-0000-000000000001` and the template workspace `…0002`. Code reads these from one constants module, so the owner service needs no new environment variable.

Every experience and evidence table gets `workspace_id uuid not null`:
- Each parent table gets `UNIQUE (id, workspace_id)`.
- Each child table points to its parent with a composite foreign key, for example `(source_id, workspace_id) → experience_sources(id, workspace_id)`. The database itself therefore rejects a child in a different workspace from its parent.
- The live-sha256 and storage-path unique indexes become `(workspace_id, …)`.

*Alternative:* store the workspace only on `experience_sources` and reach it through joins in policies and searches. Rejected: every RLS policy would become a multi-table join, the searches would need extra joins on their hot path, and nothing would stop a mismatched child row.

### D2. Two access paths with the same code: an explicit filter always, RLS on the demo path

A request context `{ mode: 'owner' | 'demo', workspaceId, client }` replaces the optional `client` argument throughout the service layer. Every direct query adds `.eq('workspace_id', ctx.workspaceId)`, and every function receives `p_workspace_id`.

- **Owner mode** (`PUBLIC_DEMO` unset): the service-role client, with `workspaceId` set to the owner constant. RLS is bypassed, so the explicit filter is the lock, behind IAP.
- **Demo mode** (`PUBLIC_DEMO=true`): a per-request `@supabase/ssr` server client built from the publishable key and the visitor's session cookies. `workspaceId` comes from the database (D3), never from the request. RLS applies.

**Policies.** RLS policies on all seven tables are `workspace_id = (select public.current_workspace_id())`, for `using` and `with check`. `current_workspace_id()` is a `SECURITY DEFINER STABLE` function. It returns the caller's demo workspace from `auth.uid()`, only while `expires_at > now()`.

**Functions.** They stay `SECURITY INVOKER`, so RLS applies inside them under a visitor session. Each first asserts that `p_workspace_id` equals `current_workspace_id()` when the role is `authenticated`, so a mismatch fails with a clear error instead of an empty result. Grants extend to `authenticated` for the functions and tables the pipeline uses, but never to `anon`.

*Alternatives:*
- Service role on both services with explicit filters only. Rejected: one missed filter on a public service leaks data, which is the failure the proposal exists to prevent.
- `SECURITY DEFINER` wrappers for the demo. Rejected: they bypass RLS, so the second lock would disappear.

### D3. The demo session lives in `proxy.ts`, and the workspace in one RPC

For demo-mode requests (static assets excluded by the matcher), `proxy.ts`:
1. Builds the `@supabase/ssr` client from request cookies and verifies the session with `auth.getUser()`, which asks the auth server, so a forged or revoked cookie fails. With no valid anonymous session, it calls `auth.signInAnonymously()`, but only for a person opening a page: a `GET` document navigation whose user agent is not a link preview, crawler or script. Any other request without a session (API calls, client navigations, prefetches, `HEAD` probes, bots) goes ahead with no workspace. Without this rule, requests sent before the first response set the cookie each created a user and workspace: one local visit created six.
2. Calls `ensure_demo_workspace()` (`SECURITY DEFINER`), which returns `{ workspace_id, status: 'active' | 'created' | 'expired', expires_at }` for `auth.uid()`:
   - **`created`:** on a full page load, the proxy seeds the workspace (D4) before forwarding the request. API calls never wait for seeding. A failed seed is logged, and the workspace stays `created` so the next page load tries again.
   - **`expired`:** on a page load (the same rule as step 1), the proxy signs the visitor out, signs in a new anonymous user, repeats step 2, and sets a one-time `demo_workspace_expired` cookie that the banner reads. Other requests with an expired workspace fail closed until then.
3. Passes the workspace id and expiry to the app in request headers that the proxy itself sets, after removing any incoming copies.

Cookies are `httpOnly`, `SameSite=Lax`, and `Secure` in production: the proxy pins these options on every auth cookie it writes, overriding the `@supabase/ssr` defaults, because no browser code talks to Supabase. Any setup failure forwards the request without workspace headers, so route handlers fail closed with `demo-session-missing`.

Every anonymous sign-in comes from the demo service's egress address, not the visitor's, so Supabase's per-IP limit on anonymous sign-ins (30 an hour by default) applies to all visitors together. The owner keeps the default for now as a brake on new visitors (about 30 an hour); model spend is bounded separately by the quotas (D6). The hosting doc says how to raise it in Auth → Rate Limits (D8).

*Alternatives:*
- Create the workspace lazily in route handlers. Rejected: Server Components cannot set cookies, so expiry renewal would break on page loads.
- A homemade signed cookie with no Supabase auth. Rejected: RLS needs a JWT whose identity the database can read.

### D4. Seed by replaying the pipeline with the template's results in place of the models

The template workspace holds one fictional profile that has run through the real pipeline: extracted, parsed, approved and indexed with embeddings. An owner-run command, `npm run demo:template` (`app/lib/workspace/cli/buildDemoTemplate.ts`), builds it with the service role and the template context. It runs once and again whenever the sample, the parse prompt or the chunking changes.

Seeding (`app/lib/workspace/demoSeed.ts`) runs the normal pipeline in the visitor's workspace, with the visitor's session, on the same bundled bytes: upload, extract, parse, approve and index. Two steps get the template's results instead of a model:
- Parse uses an injected generator that returns the template's approved content under the new source, extraction and revision ids. Extraction is deterministic, so block ids match. A changed text hash stops seeding with "rebuild the template".
- Index uses an embedding function that looks each chunk up in the template's embeddings (`read_demo_template_embeddings`), and fails rather than call the model on a miss.

Seeding is resumable from whatever state an interrupted run left, makes no model call and counts against no quota. `mark_demo_workspace_seeded()` then flips the status to `active`.

Copying rows in SQL (`seed_demo_workspace`) was the first plan. It was dropped during implementation: `approved_json` embeds the source, extraction and revision ids and is hashed, and the parent and chunk rows embed logical ids derived from them, so a copy would either break the hashes or need a second, SQL-side implementation of the canonical revision. The replay reuses the one implementation, and every invariant trigger sees ordinary pipeline writes.

**Two sample files** ship in the repo, both fictional:
- `seeded-profile.docx`: the bytes behind the template.
- `upload-sample.docx`: a different experience offered by the "use a sample file" button.

They differ so the upload sample is never treated as a duplicate of the seeded source.

*Alternatives:*
- Run the pipeline with the models for each visitor. Rejected: model cost and about a minute of latency on first visit.
- Copy the template rows in SQL. Rejected during implementation, as above.
- Empty workspaces. Rejected: the first fit check would have no evidence.
- A shared read-only template file. Rejected: download and delete would need special cases.

### D5. Storage under a workspace prefix

New uploads go to `<workspace_id>/<existing path shape>`. Policies on `storage.objects` let `authenticated` select, insert, update and delete in bucket `experience-sources` only where `(storage.foldername(name))[1] = current_workspace_id()::text`.

The owner's existing objects keep their unprefixed paths. Only the service role can reach them, and no visitor's workspace id can match an unprefixed path.

### D6. Quotas and the global cap in the database

Two tables hold usage:
- `demo_usage(workspace_id, kind, count)`, with kinds `parse`, `index` and `fit_check`.
- `demo_daily_usage(day date pk, model_requests int)`.

`consume_demo_quota(p_kind)` (`SECURITY DEFINER`) locks the rows, checks the workspace limit and the global cap, and either increments both or returns `{ allowed: false, limit: 'workspace' | 'global', kind }`. The server calls it in demo mode before every model-backed step (parse, index embeddings, fit check). Extraction calls no model and is not counted. The live-source limit is checked inside `reserve_experience_source` by counting the workspace's live sources. The demo upload size limit is checked before reading the body.

Defaults, which environment variables can override:

| Limit | Default |
| --- | --- |
| Live sources per workspace (the seeded one included) | 5 |
| Upload size (owner keeps 10 MB) | 2 MB |
| Parse runs per workspace | 10 |
| Index runs per workspace | 10 |
| Fit checks per workspace | 15 |
| Global model-backed requests per UTC day (`DEMO_DAILY_CAP`) | 300 |

A refused request returns a 429 with code `demo-quota-reached` or `demo-capacity-reached`, which the UI maps to a message. Setting `DEMO_DAILY_CAP=0` is the kill switch for model spend.

*Alternative:* in-memory counters. Rejected: Cloud Run instances neither share nor keep memory.

### D7. Expiry is immediate, and deletion runs hourly as a Cloud Run Job

Demo workspaces get `expires_at = created_at + 48h` (`DEMO_WORKSPACE_TTL_HOURS`). Because `current_workspace_id()` ignores expired rows, an expired workspace is invisible at once, whether or not cleanup has run.

The cleanup is a Cloud Run Job `jd-fit-demo-cleanup`, built from the same image and started by Cloud Scheduler every hour. It runs a plain ESM entry point copied into the image, `scripts/demo-cleanup.mjs`, which calls the Supabase REST, Storage and Auth admin APIs with `fetch` and the service role. (The standalone build bundles `@supabase/supabase-js` into its server chunks, so the image has no copy of the library to import.) For each expired demo or eval workspace, it:
1. Removes the storage objects under the workspace prefix.
2. Calls `delete_workspace(id)`, which deletes its rows. Children go first, or through composite foreign keys with `ON DELETE CASCADE` from `workspaces`.
3. Deletes the anonymous auth user.

Every step is idempotent, so a failed run is finished by the next one.

*Alternative:* an HTTP cleanup endpoint called by Scheduler with a shared secret. Rejected: it would need the service-role key on the public service, or an IAP-authenticated scheduler call into the owner service. A job has no public surface and keeps the demo service free of the service-role key.

### D8. Hosting

The CI `deploy` job builds the image once, then:
- **`jd-fit-check`:** deployed as today (IAP, service role).
- **`jd-fit-check-demo`:**
  - Settings: invoker check off (`--no-invoker-iam-check`, set once when the owner creates the service, because the CI deployer's Cloud Run Developer role cannot set it and a deploy keeps it), `PUBLIC_DEMO=true`, `SUPABASE_PUBLISHABLE_KEY` as a plain environment variable, `GEMINI_API_KEY` from Secret Manager.
  - Identity: runtime service account `jd-fit-demo-runtime`, which has no access to the service-role secret.
  - Scale and timeout: `--max-instances 1`, timeout 600.
- **`jd-fit-demo-cleanup`:** deployed as a job with `gcloud run jobs deploy`, runtime service account `jd-fit-cleanup-runtime` with the service-role secret, and the cleanup command.

The publishable key is not named `NEXT_PUBLIC_*`, so the CI image check still finds nothing inlined. One-time setup stays outside the workflow and is documented in the hosting docs: service accounts and IAM, the Scheduler trigger, and enabling anonymous sign-ins in Supabase.

### D9. Demo UI

The root layout reads the mode and expiry from the proxy headers on the server and renders:
- A demo banner with the expiry time.
- The one-time expired notice.
- The upload notice and the sample-file button on the upload screen.
- "Demo visitor" in the account menu.

No `NEXT_PUBLIC_*` flag is used. Quota and capacity errors appear as inline messages where the request was made. Owner mode renders none of this.

### D10. Evaluations run in their own workspace

Corpus `seed` creates an `eval` workspace with a 24-hour expiry as a safety net, records its id in the run manifest, and passes an owner-mode-style context (service role and that workspace) to the ingestion port and to `evaluateJobDescription`. `teardown` deletes the workspace. Seeded evaluation data therefore no longer sits beside the owner's sources.

## Evaluation plan

The retrieval logic is unchanged, so this is a parity check of **live JD-fit**. Parse coverage does not apply; see proposal.md, Impact.

- **Baseline:** current `main`, before any code change: `npm run eval:rag:live -- --repeat 3 --decision`.
- **Candidate:** this branch with the migration applied, the same command. The harness seeds into an `eval` workspace (D10), and every search is workspace-filtered.
- **Measures:** label agreement (aggregate and per fixture), citation validity, unsupported claims, distractor precision, years retrieval recall.
- **Decision rule:**
  - Accept if the candidate's median label agreement is within 0.05 of the baseline (the existing ceiling-gap rule), citation validity and unsupported claims are no worse than the baseline's worst repeat, and every fixture's anchors still reach the judge.
  - A larger drop means the workspace filter is excluding eligible passages, so it is a bug to fix, not a trade-off to accept.
- **Records:** the offline `eval:rag` stays in CI unchanged. Copy the runs to `docs/evals/` with a row in its README, and add a short decision record to `app/lib/experience/README.md`.

## Risks / Trade-offs

- **A function or direct query misses the workspace filter.**
  - On the demo path, RLS refuses the rows anyway.
  - On the owner path, `supabase/checks/workspace_isolation.sql` asserts that every table and function returns only the caller's rows for two workspaces, under both `authenticated` claims and `service_role` with explicit ids. A static test also fails if a `.from('<experience table>')` call has no `workspace_id` condition.
- **Brief owner outage between the migration and the deploy.** Old code calls the dropped signatures. → Apply the migration immediately before merging. The owner is the only user of that service. No default `workspace_id` is added as a bridge, because a default to the owner would be exactly the leak this change prevents.
- **Anonymous sign-up abuse.** A script could mint many workspaces. → Supabase's per-IP limit on anonymous sign-ins, small seeded rows, a 48-hour expiry and a global model cap bound both storage and spend. Add Cloudflare Turnstile later if sign-ins spike. It would add a step to the first visit but change no spec here.
- **Public URL blocked by organization policy.** If the GCP project ever sits under an organization that restricts public access, `--no-invoker-iam-check` is refused. → The project is personal today. The deploy step fails loudly rather than silently serving behind IAM.
- **The template goes stale when pipeline versions change.** → A seeded revision is a valid historical revision, and fit checks read approved content, which does not depend on prompt versions. Rebuild the template only when the sample content changes.
- **The proxy adds an RPC to every demo request.** → It is one indexed lookup. Static assets are excluded by the matcher, and the owner service skips the proxy logic entirely.
- **Visitors upload real CVs.** → The upload notice warns them, the workspace is private, the data is deleted after 48 hours, and the files go only to Gemini, as on the owner service.

## Migration Plan

1. On the change branch, run the live JD-fit baseline on `main` (Evaluation plan).
2. Write the migration:
   - Create `workspaces` and insert the owner and template rows.
   - Add nullable `workspace_id` columns, backfill them to the owner, then set them `NOT NULL`.
   - Add the composite keys and per-workspace unique indexes.
   - Drop and recreate the functions with `p_workspace_id`.
   - Add `current_workspace_id`, `ensure_demo_workspace`, `mark_demo_workspace_seeded`, `read_demo_template`, `read_demo_template_embeddings`, `consume_demo_quota` and `delete_workspace`.
   - Add the RLS and storage policies and the grants.

   Write `supabase/rollback/public_demo_workspaces.sql` alongside it.
3. Before merging: apply the migration to the remote project, run the SQL checks, enable anonymous sign-ins, run `npm run demo:template`, and complete the one-time GCP setup.
4. Merge. CI deploys the owner service, the demo service and the job. Verify that the owner URL works unchanged and that the demo URL creates a seeded workspace.
5. **Rollback:**
   - Demo only: delete `jd-fit-check-demo` or set `DEMO_DAILY_CAP=0`.
   - Full: redeploy the previous image to the owner service and run the rollback script. It restores the old functions, drops the policies and new functions, and drops `workspace_id` after deleting non-owner rows.

## Open Questions

- The exact quota defaults in D6 can be tuned from real usage without changing the specs.
- A custom domain for the demo URL (for example `demo.<domain>`) can be added later. Until then, the README links the Cloud Run URL.
