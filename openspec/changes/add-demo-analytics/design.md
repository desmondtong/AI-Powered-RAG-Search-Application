# Design

## Context

See proposal.md (Why). The demo, as built by `add-public-demo-workspaces`, works like this:

- **Proxy.** `proxy.ts` runs on the Node.js runtime, the Next 16 default for Proxy. On the demo service it calls `handleDemoProxy` (`app/lib/workspace/demoProxy.ts`). Only a person's page load (`maySignIn`) may start an anonymous session. The proxy then calls `ensure_demo_workspace()` and, for a new workspace, seeds the sample profile through the normal pipeline. Seeding uses no quota.
- **Visitor permissions.** The visitor's session uses the publishable key and RLS. The demo service has no service-role key.
- **Quotas.** They are enforced in the database by `consume_demo_quota(kind, workspace_limit, global_cap)` (security definer). It keeps per-workspace counts in `private.demo_usage` and a daily model-call count in `private.demo_daily_usage`. A trigger, `b_enforce_demo_source_limit`, caps live sources.
- **Cleanup.** The hourly Cloud Run Job `jd-fit-demo-cleanup` runs `scripts/demo-cleanup.mjs` with the service-role key. It lists expired workspaces, removes their files, calls `delete_workspace`, and deletes the anonymous user.
- **Owner service.** It acts in the owner workspace with the service role behind IAP. `isPublicDemo()` switches between the two modes.
- **Sample files.** `public/demo/seeded-profile.docx` is used for seeding, and `public/demo/upload-sample.docx` is the "Use a sample file" upload.
- **Supabase plan.** Free plan: 1 GB of file storage and about a day of logs.

## Goals / Non-Goals

**Goals:**
- One durable row per visitor, so totals, funnel, sources and recent visits are simple queries over one table.
- Counting happens in the same database functions that already guard each action, so the counts can't drift from what actually happened.
- No new secret on the demo service, no third-party call with a visitor's IP, and no browser-side tracking.
- The owner service's behavior is unchanged apart from the new page.

**Non-Goals:**
- Page views, time on site, click paths and returning-visitor identification across workspaces.
- Live updates on the activity page: it is rendered per request, and reload to refresh.
- Alerts or notifications.
- Analytics for the owner service.
- Excluding the owner's own visits by IP: the owner tags their checks with `?ref=test` instead.

## Decisions

### D1. One `private.demo_visits` row per workspace, with no foreign key
The table is keyed by `workspace_id`, with no foreign key to `public.workspaces`, so `delete_workspace` leaves it in place.

**Columns:**
- `created_at`
- `source`
- `device`, `os`, `browser`
- `country`, `network`
- counters: `sample_uploads`, `own_uploads`, `parses`, `index_runs`, `fit_checks`, `fit_checks_after_index`, `quota_refusals`, `cap_refusals`, `errors`
- `first_fit_check_at`, `last_active_at`

**Access:** revoked from `anon` and `authenticated`, like the other private tables. It is written only by security-definer functions.

**Alternative considered:** keep progress in the workspace rows and write a summary row when cleanup deletes the workspace. Rejected for two reasons. Visits younger than 48 hours would be missing from the page. And a failed or late cleanup would lose or delay data.

### D2. Visitor details are worked out in the proxy and stored by `ensure_demo_workspace(p_visit jsonb DEFAULT NULL)`
On a page load allowed to sign in, the proxy builds `{source, device, os, browser, country, network}` from the request. It passes the object to `ensure_demo_workspace`, which inserts the visit row in the same statement that inserts a new workspace. Nothing happens when the workspace already exists, so later requests can't change the source.

**Validation in the function:**
- values are trimmed to fixed lengths;
- `device` must be `phone`, `tablet`, `desktop` or `unknown`;
- a missing or invalid object stores `unknown` values, but the row is still written.

**Defaulted parameter:** the old app build keeps working against the new function during the deploy.

**Alternatives considered:**
- A separate RPC after creation: an extra round trip, and a window in which a visit has no row.
- Deriving visits from Cloud Run logs: not linked to what the visitor did, and it needs Logging IAM for the owner service.

### D3. Client IP from `X-Forwarded-For`, looked up offline, then dropped
Cloud Run's front end appends the connecting client's address to `X-Forwarded-For`, so the address is taken from the right-hand end of the header.

**Verified against real traffic:** the implementation's test compares this with the `remoteIp` in the request logs on a hosted test request. A visitor who forges the header can only distort their own row.

**Lookup:** the address is looked up in two databases, read once per instance with `mmdb-lib` (no dependencies):
- **DB-IP Lite country** gives the ISO code;
- **DB-IP Lite ASN** gives the network owner's name.

The address is then dropped. It never leaves the function that does the lookup.

**Alternatives considered:**
- MaxMind GeoLite2: needs an account and a license-key secret in CI.
- Hosted lookup APIs: they send the visitor's IP to a third party, which the spec forbids.
- Cloud Load Balancing geo headers: would need a load balancer in front of the demo, which costs money and adds setup.

DB-IP Lite is CC BY 4.0. The activity page shows the attribution.

### D4. The databases are downloaded at image build time, and missing data reads as `unknown`
**Download:** the Dockerfile build stage downloads `dbip-country-lite-YYYY-MM.mmdb.gz` and `dbip-asn-lite-YYYY-MM.mmdb.gz`. It tries the current month, then the previous month. It unzips them to `/app/data/geo/`, which is copied into the runtime stage, and opens each file once to check it.

**Failure handling:**
- **Download fails:** the build prints a warning and carries on. A DB-IP outage shouldn't block a deploy.
- **CI check:** the image job reports whether the files are present, as it already does for the cleanup entry point.
- **Local development:** has no files and stores `unknown`.

Each deploy picks up the current month's data.

### D5. A small built-in user-agent parser, not a library
A table of regular expressions maps the user agent to:
- **device:** iPhone or Android "Mobile" is phone; iPad or Android without "Mobile" is tablet; anything else is desktop;
- **OS:** iOS, iPadOS, Android, Windows, macOS, ChromeOS, Linux;
- **browser:** Edge, Samsung Internet, Firefox, Chrome, Safari, plus LinkedIn's in-app browser.

**Alternative considered:** `ua-parser-js` is AGPL from v2, and the detail it adds isn't needed. The parser has unit tests over real user-agent strings, including the iPhone Safari one seen in the request logs.

### D6. Source resolution
In order:
1. **`ref` query parameter:** lower-cased, anything outside `[a-z0-9-]` stripped, cut to 40 characters, and ignored if empty.
2. **Referrer host:** `www.`, `m.` and `l.` prefixes are dropped. A small alias table maps `lnkd.in`, `android-app://com.linkedin.android` and `linkedin.android` to `linkedin.com`, and `t.co` to `x.com`. The demo's own host is ignored.
3. **Otherwise `direct`.**

`ref` is read only from the page load that creates the workspace.

### D7. Progress is counted where each action is already guarded
- **`consume_demo_quota`:** it already locks the workspace's usage row. It now also:
  - increments the visit's `parses`, `index_runs` or `fit_checks` when allowed;
  - adds to `fit_checks_after_index` when `index_runs > 0`;
  - sets `first_fit_check_at` the first time;
  - increments `quota_refusals` or `cap_refusals` when refused;
  - always updates `last_active_at`.
- **Uploads:** a new `AFTER INSERT` trigger on `experience_sources` covers demo workspaces only.
  - It skips workspaces whose `seeded_at` is null, so seeding never counts.
  - It counts `sample_uploads` when the file's SHA-256 matches the upload sample, and `own_uploads` otherwise.
  - The sample's hash is returned by `private.demo_upload_sample_sha256()`. A unit test keeps it equal to the hash of `public/demo/upload-sample.docx`, in the same way the seed file is tied to the template.
- **Errors:** `record_demo_error(p_step)` is callable by `authenticated` and increments `errors` for `current_workspace_id()`. A shared helper calls it in demo mode when the upload, extract, parse, index or fit-check route answers with a 5xx. It is best effort: a failure to record is only logged.

### D8. Refused sign-ins are counted by a narrow anonymous function
When `maySignIn` is true and `signInAnonymously` fails, the proxy calls `record_demo_signin_refused()` through a session-less publishable-key client. The function:
- is security definer, granted to `anon`;
- only increments `private.demo_daily_usage.signin_refusals` for the current UTC day;
- stops counting at 10,000 a day.

**Abuse:** the worst case is an inflated number. The publishable key lives only on the server, so calling this directly would mean finding that key first.

**Alternative considered:** structured log lines only. Rejected: Supabase keeps logs for about a day, and the owner page would need Logging IAM.

### D9. The activity page is a server page reading one owner-only RPC
`app/activity/page.tsx`:
- returns `notFound()` when `isPublicDemo()`;
- reads `?days=7|30|90` (default 30);
- calls `read_demo_activity(p_days, p_daily_cap, p_storage_limit_bytes)` with the service role. The function is granted to `service_role` only. It returns one JSON object with `totals`, `sources`, `funnel`, `health` and `latest`, and leaves out test visits (`source LIKE 'test%'`) everywhere except `latest`, where they are marked.

**Health:**
- **Daily cap:** `DEMO_DAILY_CAP` if the owner service has it, otherwise 300.
- **Storage limit:** `DEMO_STORAGE_LIMIT_BYTES`, default 1 GiB.
- **Storage used:** the sum of `storage.objects` sizes under live demo workspace prefixes.

**Layout:** the page uses the existing `PageShell`, plain tables and CSS bars, with no chart library. The account menu links to it only when not in demo mode.

**Alternative considered:** several queries from the app. Rejected: one RPC keeps the private tables behind a single reviewed function.

### D10. Retention runs in the existing cleanup job
`prune_demo_analytics(p_days DEFAULT 365)` is granted to `service_role`. It deletes visit rows and `demo_daily_usage` rows older than the cutoff. `scripts/demo-cleanup.mjs` calls it after the workspace loop and reports the counts. A prune failure is reported in the run's result but doesn't undo workspace cleanup.

### D11. Notice copy
`DEMO.banner` gains one sentence: "We keep anonymous usage stats (device, country, network), never your IP address." No consent prompt: nothing is stored on the visitor's device for analytics.

## Risks / Trade-offs

- **The network name can reveal an employer** for a visitor on a corporate network. → It's the intended signal, it's coarse, and the banner discloses it. The visit row holds no IP and nothing that links two visits.
- **Bots that send a browser user agent and real page-load headers are counted as visitors.** → They are rare. They are already capped by the sign-in limit, and they show up as visits that never run a fit check.
- **The owner's own visits inflate the counts unless tagged.** → `?ref=test` is excluded. The activity page reminds the owner of it.
- **`X-Forwarded-For` parsing could pick the wrong address if Google changes the header format.** → The lookup falls back to `unknown`, and the hosted check in tasks verifies it.
- **The DB-IP download fails at build time.** → The build continues and new visits show `unknown` until the next deploy. The CI image check makes it visible.
- **Extra writes on every quota call and upload.** → One row update each, in the same transaction as existing row locks. Demo traffic is low.
- **The anonymous refusal counter could be inflated.** → It is capped per day and the key is server-only. It affects only a number on the owner's page.

## Migration Plan

1. **Apply the migration to Supabase** before deploying, so old code keeps working against it:
   - new table and column, new functions, the trigger, and the updated `ensure_demo_workspace` and `consume_demo_quota` with backward-compatible signatures.
   - Run `supabase/checks/demo_analytics.sql`.
2. **Merge to main.** CI builds the image with the geo databases and deploys the owner service, the demo service and the cleanup job.
3. **Verify on the hosted services:**
   - opening the demo with `?ref=test` creates a visit row with the expected source, device and country;
   - the activity page lists it as a test;
   - the demo returns 404 for `/activity`.
4. **Rollback:** `supabase/rollback/demo_analytics.sql` restores the previous function bodies and drops the trigger, functions, column and table. Redeploying the previous image restores the app. The old functions ignore the extra argument, so the order doesn't matter.
