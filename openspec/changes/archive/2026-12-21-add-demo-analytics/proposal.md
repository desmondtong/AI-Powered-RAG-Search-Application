# Proposal

## Why

The public demo exists so recruiters can try JD Fit Check, but the owner can't tell whether it is working. Demo workspaces and their anonymous users are deleted after 48 hours. Supabase keeps its logs for about a day. Cloud Run's request logs show IP addresses and URLs but not what a visitor did. So "did the people I sent it to open it, did they try it, and did anything stop them?" has no answer today. On 2026-12-21 the only way to count visitors was to cross-read the database and request logs by hand: one outside visitor since launch, who ran no fit check.

## What Changes

- **A visit record per demo visitor.** It is created when a visitor's workspace is created and kept after the workspace is deleted. It records:
  - where the visitor came from: a `?ref=` tag on the shared link, otherwise the referring site, otherwise "direct";
  - device class, operating system and browser, taken from the user agent;
  - country and network owner, looked up from the IP address with an offline database bundled in the image. The IP itself is never stored and is never sent to a third party.
- **Progress tracking on that record**, updated by the database functions the demo already uses:
  - samples and own files uploaded;
  - parse and index runs;
  - fit checks, and fit checks run after an index;
  - quota refusals, daily-cap refusals and server errors in the visitor's steps.
- **A daily count of refused anonymous sign-ins.** Visitors turned away by the Supabase sign-in limit never get a workspace, so this is the only place they show up.
- **A new owner-only Demo activity page** on the owner service, behind IAP. The demo service doesn't serve it.
  - **Totals:** visitors, how many tried a fit check, how many used their own file, how many were turned away.
  - **Visits by source.**
  - **Progress funnel.**
  - **Health:** sign-in refusals, quota and cap hits, errors, today's model calls against the cap, and demo storage against the free-plan limit.
  - **The latest visits.**
  - **Range filter:** 7, 30 or 90 days.
- **Test visits left out of the totals:** visits tagged with a `test` ref (for example `?ref=test`) are excluded, so the owner's own checks don't count.
- **A one-line notice** on every demo page that anonymous usage stats (device, country, network) are recorded.
- **Retention:** visit records are kept 365 days, after which the hourly cleanup job deletes them.

## Capabilities

### New Capabilities
- `demo-analytics`: records how the public demo is used (visit source, visitor device and rough location without storing the IP, progress through the workflow, refusals and errors) and shows it to the owner on a private page.

### Modified Capabilities
- `public-demo`:
  - **Demo notices:** demo pages also state that anonymous usage stats are recorded.
  - **Demo workspace expiry:** the cleanup keeps the workspace's visit record (it holds no workspace content) and also deletes visit records older than the retention period.

## Impact

- **Database:** a new migration adds:
  - a private `demo_visits` table, and a sign-in-refusal column on `private.demo_daily_usage`;
  - updates to `ensure_demo_workspace` and `consume_demo_quota`, plus a demo source-insert trigger;
  - small security-definer functions for recording refusals and errors, reading the activity page's data (service role only) and pruning old visits.

  It also needs a rollback script and a check script, like the existing demo migration.
- **App:**
  - the demo proxy (`app/lib/workspace/demoProxy.ts`) works out a new visitor's details at workspace creation and records refused sign-ins;
  - the upload, extract, parse, index and fit-check routes report server errors in demo mode;
  - new page `app/activity/`, linked from the account menu on the owner service only;
  - the demo banner text changes (`app/lib/experience/workspace/copy.ts`).
- **Cleanup job:** `scripts/demo-cleanup.mjs` also deletes visit records older than 365 days.
- **Dependencies and image:**
  - a small MMDB reader package;
  - the DB-IP Lite country and ASN databases (CC BY 4.0, attribution shown on the activity page), downloaded when the image is built (`Dockerfile`). Without them the lookups return "unknown", which keeps local development working.
- **Privacy:** no IP address, user-agent string, cookie or browser script is added. What's stored is coarse (country, network owner, device class). Demo pages carry a notice.
- **Evaluations:** none apply. This change doesn't touch parsing, chunking, embedding, search, the JD-fit prompts or the scorers.
- **Owner service:** its behavior is unchanged apart from the new page. Owner requests never create visit records.
