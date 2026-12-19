# Proposal

## Why

The hosted app is reachable only by the owner, through IAP, so recruiters and other visitors cannot try it. The app also holds a single tenant: no table records an owner, and every query reads every row. Opening it up as it stands would show the owner's real experience data to every visitor and let visitors change it. This change lets anyone try the whole workflow (upload, review, approve, index, fit check) in a private, temporary workspace, while the owner's data stays behind IAP.

## What Changes

- **Workspaces.** A `workspaces` table records one workspace per tenant: `owner` (the existing data), `demo` (one per anonymous visitor) and `template` (the sample data that seeds demo workspaces).
- **BREAKING (database):** every experience and evidence table gains a non-null `workspace_id`. Existing rows are backfilled into the owner workspace. Composite foreign keys keep a child row in its parent's workspace.
- **Scoped functions and indexes.** Every experience database function, the approved-search functions included, takes a workspace and reads or writes only that workspace's rows. Duplicate-upload detection and the other uniqueness rules apply within one workspace, not across the whole database.
- **Row-level security as the second lock.** Policies admit a signed-in Supabase user only to rows in their own workspace. The demo service talks to Supabase as the visitor, not with the service-role key, so the database refuses rows from other workspaces even if code omits a filter.
- **Workspace-scoped file storage.** Experience files are stored under a workspace prefix, with storage policies to match.
- **One image, two modes.** `PUBLIC_DEMO=true` puts the image in demo mode:
  - On a visitor's first request, the server signs them in anonymously through Supabase and gives them a new workspace. The session lives in an httpOnly cookie, and there is no login screen.
  - Each new workspace is seeded with a fictional sample experience that is already approved and indexed, so a fit check works at once. A "use a sample file" option lets the visitor run the whole pipeline without uploading their own documents.
  - Workspace quotas (sources, file size, pipeline runs and fit checks) and a global daily cap on model calls bound cost.
  - Demo workspaces expire after 48 hours. Expired workspaces become invisible at once, and an hourly cleanup job deletes their rows and stored files.
  - A banner says the workspace is temporary and private to the visitor, gives its expiry time, and asks visitors not to upload confidential documents.
- **Owner mode is unchanged for the owner.** Without the flag, the existing IAP-protected service uses the service-role key, pinned to the owner workspace.
- **A second Cloud Run service and a cleanup job.** The deploy workflow also deploys `jd-fit-check-demo` from the same image, publicly reachable, in demo mode and without the service-role key. A Cloud Run Job built from the same image runs the cleanup, and Cloud Scheduler starts it hourly.
- **Workspace-scoped evaluations.** The live evaluation harness seeds and tears down in its own `eval` workspace instead of beside the owner's data.

## Capabilities

### New Capabilities
- `workspace-isolation`: How experience and evidence data belong to exactly one workspace, how every read, write, search and stored file is confined to it, and how the database enforces that boundary.
- `public-demo`: The public demo service. Covers anonymous visitor workspaces, sample seeding, quotas and the global cap, expiry and cleanup, and the visitor-facing notices.

### Modified Capabilities
- `production-hosting`: The private access requirement now covers the owner service only. New requirements add the public demo service and the scheduled cleanup job. Automated deployment now deploys both services and the job from one image, the scale ceiling applies to each service, and the secrets requirement keeps the service-role key off the demo service.
- `structured-project-ingestion`: Byte-identical uploads resolve to an existing source only within the same workspace. Private source retention authorizes a file download by the requester's workspace as well as by the owner boundary.
- `jd-fit-evaluation`: Fit checks evaluate every eligible indexed source *in the requester's workspace*, not every source in the database.

## Impact

- **Database:** a new migration covering the `workspaces` table, `workspace_id` columns, backfill, composite keys, per-workspace unique indexes, RLS policies, and new versions of all ~15 experience functions with a workspace parameter. Storage gets bucket policies. There are new SQL checks under `supabase/checks/` and a rollback script. The legacy `match_document_chunks` and `insert_project_evidence` functions stay service-role only and unused by the demo.
- **Server code:** a request workspace context, used in `app/lib/supabaseServer.ts` and a new `app/lib/workspace/`, that every route in `app/api/experiences/**` and `app/api/jd-fit` resolves. Workspace filters go into `app/lib/experience/apiService.ts`, `sourceStorage.ts`, `draftPersistence.ts`, `embeddingPreparation.ts`, `extractionSnapshot.ts`, `approvedSearch.ts` and `app/lib/jdFit/retrieval.ts`. A Next 16 `proxy.ts` handles demo sessions. There are new quota and seeding modules, plus a cleanup entry point that the job runs.
- **Sample content:** two fictional documents ship with the app: a seeded profile, pre-indexed in the template workspace, and an upload sample with a different experience.
- **UI:** a demo banner, the sample-file option on upload, and messages for a reached quota or an expired workspace. Account menu changes apply in demo mode only.
- **Dependencies:** `@supabase/ssr` for cookie-based server sessions. Anonymous sign-ins must be enabled in the Supabase project.
- **Hosting:** a second Cloud Run service, a Cloud Run Job for cleanup with a Cloud Scheduler trigger, a demo runtime identity without access to the service-role secret, and the Supabase publishable key as runtime configuration. The CI deploy job gains steps for the demo service and the job.
- **Cost:** model calls from public visitors. They are bounded by per-workspace quotas, a global daily cap, the demo service's instance ceiling and the existing S$15 budget alert.
- **Evaluations:** **live JD-fit** applies, as a parity check. Approved search and JD-fit retrieval gain a workspace filter. The ranking, prompts and models do not change, so results for one workspace must match the baseline. **Parse coverage** does not apply: extraction, structured parsing and their prompts and schemas are untouched. Only the rows they write gain a workspace.
