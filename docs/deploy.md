# Deploying JD Fit Check

The app runs on **Cloud Run** in a Google Cloud project of its own, region `australia-southeast1` (Sydney), next to the Supabase project in `ap-southeast-2`.
- **Supabase** keeps the database, vector search and source files. Gemini is called with an AI Studio key.
- **Access:** Identity-Aware Proxy (IAP) admits only the owner's Google account. The app has no login of its own, and its server uses the Supabase service-role key. The top bar's account avatar reads the email IAP forwards in `x-goog-authenticated-user-email` for display only; no page or API decision depends on it.
- **Deploys:** every push to `main` that passes CI is built into a container and deployed automatically by the `deploy` job in [`.github/workflows/ci.yml`](../.github/workflows/ci.yml).

```
browser ──► IAP (Google sign-in, allow-list) ──► Cloud Run: Next.js standalone + pdftotext ──► Supabase · Gemini
                                                   ▲ secrets from Secret Manager
GitHub main ──► CI (checks, browser, image) ──► deploy job (WIF, no keys) ──► Artifact Registry ──► Cloud Run
```

Billing: the project is linked to the owner's billing account, which carries the Google AI Pro monthly Google Cloud credit. The credit only applies while the project stays on that billing account.

## Settings at a glance

| Setting | Value | Why |
|---|---|---|
| Timeout | 600 s | Longest pipeline stage is a 120 s structured call |
| Memory / CPU | 1 GiB / 1 | `pdftotext` plus in-memory DOCX expansion (50 MB cap) |
| Min / max instances | 0 / 2 | Scale to zero; cap cost |
| Runtime identity | `jd-fit-runtime@<gcp-project-id>.iam.gserviceaccount.com` | Reads the two secrets, nothing else |
| Secrets | `supabase-service-role-key`, `gemini-api-key` (`:latest`) | Never in the repo, image or CI |
| Plain env | `NEXT_PUBLIC_SUPABASE_URL` | Read at runtime; deliberately not set during `docker build` |

The deploy job sets these flags on every deploy, so the workflow file is the source of truth for them. IAP is configured once, outside the workflow, and persists across deploys.

## One-time setup

Run these from a shell signed in as the owner (`gcloud auth login`). Values in `<angle brackets>` are yours to fill in. Never paste a secret into a command line that lands in shell history; the secret steps below read from a hidden prompt.

```bash
PROJECT_ID=<gcp-project-id>
REGION=australia-southeast1
SERVICE=<service-name>              # the SERVICE value in ci.yml's deploy job
BILLING_ACCOUNT=<billing-account-id>
OWNER=<owner-google-account>
REPO=desmondtong/AI-Powered-RAG-Search-Application
RUNTIME_SA=jd-fit-runtime@${PROJECT_ID}.iam.gserviceaccount.com
DEPLOYER_SA=github-deployer@${PROJECT_ID}.iam.gserviceaccount.com
```

### 1. Project, billing and APIs

```bash
gcloud components update
gcloud projects create "$PROJECT_ID" --name="JD Fit Check"
gcloud billing projects link "$PROJECT_ID" --billing-account="$BILLING_ACCOUNT"
gcloud config set project "$PROJECT_ID"
PROJECT_NUMBER=$(gcloud projects describe "$PROJECT_ID" --format='value(projectNumber)')

gcloud services enable run.googleapis.com artifactregistry.googleapis.com secretmanager.googleapis.com \
  iap.googleapis.com iamcredentials.googleapis.com sts.googleapis.com billingbudgets.googleapis.com
```

### 2. Artifact Registry with a cleanup policy

```bash
gcloud artifacts repositories create app --repository-format=docker --location="$REGION" \
  --description="JD Fit Check container images"

cat > /tmp/jd-fit-cleanup.json <<'EOF'
[
  {"name": "keep-latest-5", "action": {"type": "Keep"},
   "mostRecentVersions": {"packageNamePrefixes": ["web"], "keepCount": 5}},
  {"name": "delete-untagged", "action": {"type": "Delete"},
   "condition": {"tagState": "UNTAGGED", "olderThan": "7d"}},
  {"name": "delete-old", "action": {"type": "Delete"},
   "condition": {"tagState": "ANY", "olderThan": "30d"}}
]
EOF
gcloud artifacts repositories set-cleanup-policies app --location="$REGION" \
  --policy=/tmp/jd-fit-cleanup.json --no-dry-run
```

Keep rules win over delete rules, so the five newest images always survive.

### 3. Service accounts

```bash
gcloud iam service-accounts create jd-fit-runtime --display-name="JD Fit Check runtime"
gcloud iam service-accounts create github-deployer --display-name="GitHub Actions deployer"
```

### 4. Secrets

```bash
gcloud secrets create supabase-service-role-key --replication-policy=automatic
gcloud secrets create gemini-api-key --replication-policy=automatic

read -rs -p "Supabase service-role key: " SECRET && echo && \
  printf '%s' "$SECRET" | gcloud secrets versions add supabase-service-role-key --data-file=- ; unset SECRET
read -rs -p "Gemini API key: " SECRET && echo && \
  printf '%s' "$SECRET" | gcloud secrets versions add gemini-api-key --data-file=- ; unset SECRET

for s in supabase-service-role-key gemini-api-key; do
  gcloud secrets add-iam-policy-binding "$s" \
    --member="serviceAccount:${RUNTIME_SA}" --role=roles/secretmanager.secretAccessor
done
```

### 5. Deployer permissions

```bash
gcloud projects add-iam-policy-binding "$PROJECT_ID" \
  --member="serviceAccount:${DEPLOYER_SA}" --role=roles/run.developer
gcloud artifacts repositories add-iam-policy-binding app --location="$REGION" \
  --member="serviceAccount:${DEPLOYER_SA}" --role=roles/artifactregistry.writer
gcloud iam service-accounts add-iam-policy-binding "$RUNTIME_SA" \
  --member="serviceAccount:${DEPLOYER_SA}" --role=roles/iam.serviceAccountUser
```

### 6. Workload Identity Federation (keyless GitHub sign-in, `main` only)

```bash
gcloud iam workload-identity-pools create github --location=global --display-name="GitHub Actions"

gcloud iam workload-identity-pools providers create-oidc github-actions \
  --location=global --workload-identity-pool=github --display-name="GitHub Actions OIDC" \
  --issuer-uri="https://token.actions.githubusercontent.com" \
  --attribute-mapping="google.subject=assertion.sub,attribute.repository=assertion.repository,attribute.ref=assertion.ref" \
  --attribute-condition="assertion.repository == '${REPO}' && assertion.ref == 'refs/heads/main'"

gcloud iam service-accounts add-iam-policy-binding "$DEPLOYER_SA" \
  --role=roles/iam.workloadIdentityUser \
  --member="principalSet://iam.googleapis.com/projects/${PROJECT_NUMBER}/locations/global/workloadIdentityPools/github/attribute.repository/${REPO}"
```

The attribute condition is the lock: a token from a pull request, another branch or a fork is refused before it can impersonate the deployer.

### 7. Budget alert

```bash
gcloud billing budgets create --billing-account="$BILLING_ACCOUNT" \
  --display-name="JD Fit Check monthly" --budget-amount=15SGD \
  --filter-projects="projects/${PROJECT_ID}" --credit-types-treatment=include-all-credits \
  --threshold-rule=percent=0.5 --threshold-rule=percent=0.9 --threshold-rule=percent=1.0
```

Alerts go to the billing account's admins by email. Including credits means the alerts track what is actually charged after the AI Pro credit.

### 8. GitHub repository variables

None of these is a secret.

```bash
gh variable set GCP_PROJECT_ID --body "$PROJECT_ID"
gh variable set GCP_REGION --body "$REGION"
gh variable set GCP_WIF_PROVIDER \
  --body "projects/${PROJECT_NUMBER}/locations/global/workloadIdentityPools/github/providers/github-actions"
gh variable set GCP_DEPLOYER_SA --body "$DEPLOYER_SA"
gh variable set NEXT_PUBLIC_SUPABASE_URL --body "https://<project-ref>.supabase.co"
```

Until `GCP_PROJECT_ID` is set, the deploy job is skipped and CI behaves as before.

### 9. First deploy

```bash
gh workflow run CI --ref main
gh run watch
gcloud run services describe "$SERVICE" --region="$REGION" \
  --format='value(status.url,spec.template.spec.containers[0].image)'
```

The first deploy creates the service without public access. Nothing can reach it until IAP is on.

### 10. Private access with IAP

The project has no Google Cloud organization, and Google does not allow OAuth clients to be created from the command line, so IAP is first enabled in the console:

1. **Google Auth Platform → Branding** (`console.cloud.google.com/auth/branding`). Click Get started, set app name "JD Fit Check" and the owner as support email, choose audience **External**, and create.
2. **Audience**: keep the publishing status **Testing** and add the owner's Google account as a test user. That account is the only one that will be able to sign in.
3. **Cloud Run → your service → Security → Identity-Aware Proxy**: enable IAP, choose **Configure in IAP**, then **Auto generate credentials** to create the custom OAuth client and its redirect URI, and save. The console also grants the IAP service agent `roles/run.invoker`.
4. Allow the owner, then check:

```bash
gcloud iap web add-iam-policy-binding --resource-type=cloud-run --service="$SERVICE" --region="$REGION" \
  --member="user:${OWNER}" --role=roles/iap.httpsResourceAccessor

gcloud run services describe "$SERVICE" --region="$REGION" | grep -i iap      # expect: Iap Enabled: true
gcloud run services get-iam-policy "$SERVICE" --region="$REGION"               # expect the IAP service agent as run.invoker
```

If the console did not grant the invoker role ("Setting IAM permissions failed"), grant it by hand:

```bash
gcloud services identity create --service=iap.googleapis.com --project="$PROJECT_ID"
gcloud run services add-iam-policy-binding "$SERVICE" --region="$REGION" \
  --member="serviceAccount:service-${PROJECT_NUMBER}@gcp-sa-iap.iam.gserviceaccount.com" --role=roles/run.invoker
```

Check from a private browser window: the service URL must show a Google sign-in, and an account other than the owner's must be refused. `curl <service-url>/api/experiences` must not return experience data.

## Public demo

A second Cloud Run service, `jd-fit-check-demo`, runs the same image with `PUBLIC_DEMO=true` and no IAP, so anyone with the link can try the whole workflow. Each visitor gets an anonymous Supabase session and a private workspace, seeded with a fictional sample, that expires after 48 hours. Row-level security confines the visitor's session to that workspace, and the demo service holds no service-role key. A Cloud Run Job, `jd-fit-demo-cleanup`, deletes expired demo and evaluation workspaces every hour, and saved interview conversations that have expired in any workspace, the owner's included. It reports the number as `conversations.removed`. Apply `20261223150000_agent_threads.sql` before deploying a build whose job calls it; without the function the job reports an error for that step and still does the rest.

| Setting | Owner service `jd-fit-check` | Demo service `jd-fit-check-demo` | Cleanup job `jd-fit-demo-cleanup` |
|---|---|---|---|
| Access | IAP, owner only | Public (invoker check off, set once by the owner) | Cloud Scheduler only |
| Runtime identity | `jd-fit-runtime` | `jd-fit-demo-runtime` | `jd-fit-cleanup-runtime` |
| Secrets | service-role key, Gemini key | Gemini key only | service-role key only |
| Plain env | `NEXT_PUBLIC_SUPABASE_URL`, `RESUME_TAILOR` | plus `PUBLIC_DEMO=true`, `SUPABASE_PUBLISHABLE_KEY`, `DEMO_DAILY_CAP` | `NEXT_PUBLIC_SUPABASE_URL` |
| Max instances | 2 | 1 | one task |

Demo limits: 5 live files and 6 stored objects per workspace, 2 MB uploads, and per workspace 10 parses, 10 index runs, 15 fit checks, 3 interviews of 10 questions and 3 resume bullet runs. The whole demo stops calling models after `DEMO_DAILY_CAP` model requests a day (UTC), 300 by default. The per-workspace limits can be changed with `DEMO_PARSE_LIMIT`, `DEMO_INDEX_LIMIT`, `DEMO_FIT_CHECK_LIMIT`, `DEMO_INTERVIEW_LIMIT` and `DEMO_RESUME_TAILOR_LIMIT`; the database never allows more than 3 interviews' worth of model turns.

Resume bullets are on. To turn them off on both services, run `gh variable set RESUME_TAILOR --body off` and redeploy. Apply `20261225120000_resume_tailor_quota.sql` first: without it the demo refuses every run. `supabase/checks/resume_tailor_quota.sql` checks it and `supabase/rollback/resume_tailor_quota.sql` removes it.

### One-time demo setup

Run after the owner setup above, with the same shell variables.

**Supabase** (dashboard, project `<project-ref>`):

1. **Authentication → Sign In / Providers**: turn on **Allow anonymous sign-ins**.
2. **Authentication → Rate Limits**: decide on **anonymous sign-ins per hour**. Every visitor's sign-in reaches Supabase from the demo service, not from the visitor's own address, so the per-IP limit (30 an hour by default) is shared by all visitors: roughly 30 new visitors an hour. It is kept at the default as a brake on new visitors; once it is reached, a new visitor's actions fail with "Reload the page to start a new one" until the hour passes. Raise it (300 matches the daily model cap) if real visitors are turned away. Model spend is bounded separately by the per-workspace quotas and `DEMO_DAILY_CAP`.
3. Apply `supabase/migrations/20261219090000_workspace_isolation.sql` and run `supabase/checks/workspace_isolation.sql` and `supabase/checks/demo_workspaces.sql`. Each check ends in a rolled-back transaction and reports `... checks passed`.
4. Build the sample that seeds every visitor's workspace: `npm run demo:template -- build` (with the owner's `.env.local`). Rebuild it with `-- build --replace` whenever `public/demo/seeded-profile.docx`, the parse prompt or the chunking changes; seeding refuses to run against a stale template.
5. **Project Settings → API Keys**: copy the **publishable** key (`sb_publishable_…`). It is meant for clients and is not a secret.

The security advisor will then report anonymous-access policies on the seven experience tables and `storage.objects`, and signed-in access to the demo's `SECURITY DEFINER` functions. Both are intended: they are how a visitor reaches their own workspace, and each policy and function checks the caller's workspace.

**Google Cloud:**

```bash
DEMO_SA=jd-fit-demo-runtime@${PROJECT_ID}.iam.gserviceaccount.com
CLEANUP_SA=jd-fit-cleanup-runtime@${PROJECT_ID}.iam.gserviceaccount.com
SCHEDULER_SA=jd-fit-scheduler@${PROJECT_ID}.iam.gserviceaccount.com

gcloud services enable cloudscheduler.googleapis.com

gcloud iam service-accounts create jd-fit-demo-runtime --display-name="JD Fit Check public demo runtime"
gcloud iam service-accounts create jd-fit-cleanup-runtime --display-name="JD Fit Check demo cleanup job"
gcloud iam service-accounts create jd-fit-scheduler --display-name="JD Fit Check demo cleanup scheduler"

# The demo reads only the Gemini key; only the cleanup job reads the service-role key.
gcloud secrets add-iam-policy-binding gemini-api-key \
  --member="serviceAccount:${DEMO_SA}" --role=roles/secretmanager.secretAccessor
gcloud secrets add-iam-policy-binding supabase-service-role-key \
  --member="serviceAccount:${CLEANUP_SA}" --role=roles/secretmanager.secretAccessor

# The deployer may deploy as the two new identities.
for sa in "$DEMO_SA" "$CLEANUP_SA"; do
  gcloud iam service-accounts add-iam-policy-binding "$sa" \
    --member="serviceAccount:${DEPLOYER_SA}" --role=roles/iam.serviceAccountUser
done

```

Create the demo service and the cleanup job once, as the owner, from the image now on `main`. Making a service public needs `run.services.setIamPolicy`, which the deployer's Cloud Run Developer role does not have and should not get (it would let CI open the owner service too). Later deploys keep the setting; if CI ever recreated the service, it would start private.

```bash
IMAGE=$(gcloud run services describe "$SERVICE" --region="$REGION" --format='value(spec.template.spec.containers[0].image)')
SUPABASE_URL=https://<project-ref>.supabase.co

gcloud run deploy jd-fit-check-demo --region="$REGION" --image="$IMAGE" \
  --service-account="$DEMO_SA" --no-invoker-iam-check \
  --timeout=600 --memory=1Gi --cpu=1 --min-instances=0 --max-instances=1 \
  --set-secrets="GEMINI_API_KEY=gemini-api-key:latest" \
  --set-env-vars="PUBLIC_DEMO=true,NEXT_PUBLIC_SUPABASE_URL=${SUPABASE_URL},SUPABASE_PUBLISHABLE_KEY=<publishable-key>,DEMO_DAILY_CAP=300"

gcloud run jobs deploy jd-fit-demo-cleanup --region="$REGION" --image="$IMAGE" \
  --service-account="$CLEANUP_SA" --command=node --args=scripts/demo-cleanup.mjs \
  --tasks=1 --max-retries=1 --task-timeout=600 \
  --set-secrets="SUPABASE_SERVICE_ROLE_KEY=supabase-service-role-key:latest" \
  --set-env-vars="NEXT_PUBLIC_SUPABASE_URL=${SUPABASE_URL}"

gh variable set SUPABASE_PUBLISHABLE_KEY --body "<publishable-key>"
```

Until `SUPABASE_PUBLISHABLE_KEY` is set, the deploy job skips both demo steps. From then on, every deploy of `main` updates the demo service and the cleanup job to the new image.

Then start the job every hour, and let only the scheduler's identity run it:

```bash
gcloud run jobs add-iam-policy-binding jd-fit-demo-cleanup --region="$REGION" \
  --member="serviceAccount:${SCHEDULER_SA}" --role=roles/run.invoker

gcloud scheduler jobs create http jd-fit-demo-cleanup-hourly --location="$REGION" \
  --schedule="0 * * * *" --time-zone="Etc/UTC" --http-method=POST \
  --uri="https://run.googleapis.com/v2/projects/${PROJECT_ID}/locations/${REGION}/jobs/jd-fit-demo-cleanup:run" \
  --oauth-service-account-email="$SCHEDULER_SA"

gcloud scheduler jobs run jd-fit-demo-cleanup-hourly --location="$REGION"
gcloud run jobs executions list --job=jd-fit-demo-cleanup --region="$REGION" --limit=1
```

Each run prints `{"cleaned":n,"failed":[]}` to its logs. A workspace that fails is retried on the next run.

Check from a private browser window: the demo URL shows the "Demo" banner, the seeded sample and the "Use a sample file" button. `curl <demo-url>/api/experiences` with no cookies gets `401 demo-session-missing`: only a person opening a page starts a session, so API calls, link previews and crawlers never create a workspace.

### Switching the demo off

- **Models only:** `gh variable set DEMO_DAILY_CAP --body 0`, then redeploy (`gh workflow run CI --ref main`). Visitors can still browse their workspace; every parse, index run and fit check is refused with "the demo has reached today's capacity". Set the variable back to restore it.
- **Entirely:** first `gh variable delete SUPABASE_PUBLISHABLE_KEY`, so later deploys skip the demo steps, then `gcloud run services update jd-fit-check-demo --region="$REGION" --invoker-iam-check` to make the service private. Pause the cleanup schedule with `gcloud scheduler jobs pause jd-fit-demo-cleanup-hourly --location="$REGION"` only after the last workspaces have expired.

## Day-to-day

Commands use the variables set at the start of One-time setup.

- **Deploy:** merge a pull request to `main`. When `checks`, `browser` and `image` pass, `deploy` builds `…/app/web:<commit-sha>` and rolls it out. To redeploy without a code change, run `gh workflow run CI --ref main`.
- **See what is serving:** `gcloud run services describe "$SERVICE" --region="$REGION"`. The image tag and the `commit-sha` label are the commit.
- **Roll back:**
  ```bash
  gcloud run revisions list --service="$SERVICE" --region="$REGION"
  gcloud run services update-traffic "$SERVICE" --region="$REGION" --to-revisions=<previous-revision>=100
  ```
  The next merge to `main` deploys a new revision and sends traffic back to the latest.
- **Rotate a secret:** add a version (step 4's `read … | gcloud secrets versions add …`), then redeploy. Instances read `:latest` when they start.
- **Logs:** `gcloud run services logs read "$SERVICE" --region="$REGION" --limit=50`, or Logs Explorer in the console.
- **Add another person:** run step 10's `add-iam-policy-binding` with their account. While the consent screen is in Testing, also add them as a test user.
- **Tear down:** `gcloud projects delete <gcp-project-id>`. Nothing outside the project depends on it.
