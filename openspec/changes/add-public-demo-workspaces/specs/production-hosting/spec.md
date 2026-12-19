# Spec Delta

## MODIFIED Requirements

### Requirement: Private hosted access
The hosted owner service SHALL be reachable only by Google identities on an explicit allow-list, initially the owner's account alone. A request from any other identity, or with no identity, SHALL be refused before it reaches the application, so no page, API route or file download is served to it. The public demo service is the only hosted service without this boundary, and it never serves the owner's data.

#### Scenario: Allow-listed owner opens the app
- **WHEN** the owner opens the hosted owner URL and signs in with the allow-listed Google account
- **THEN** the Fit Check page loads and the Experience pages and API calls work as they do locally, on the owner's data

#### Scenario: Unknown visitor is refused
- **WHEN** a visitor opens the hosted owner URL without signing in, or signs in with an account that is not on the allow-list
- **THEN** the visitor sees a Google sign-in or access-denied page and the application receives no request

#### Scenario: Direct API call without identity
- **WHEN** a client calls an owner-service API route such as `GET /api/experiences` without an allow-listed identity
- **THEN** the call is refused before the application and returns no experience data

### Requirement: Secrets stay out of code and images
The Supabase service-role key and the Gemini API key SHALL NOT appear in the repository, the container image, the build logs or the CI configuration. Each hosted service and job SHALL read the secrets it uses at runtime from a managed secret store that only its runtime identity can read. The public demo service SHALL NOT be given the Supabase service-role key.

#### Scenario: Image inspection reveals no secret
- **WHEN** the deployed container image's layers and environment are inspected
- **THEN** neither the service-role key nor the Gemini API key is present

#### Scenario: Secret is rotated
- **WHEN** the owner adds a new version of either secret and redeploys or restarts the service or job that uses it
- **THEN** it uses the new value without any code or image change

#### Scenario: Demo service configuration is inspected
- **WHEN** the demo service's runtime configuration is inspected
- **THEN** it holds the Supabase publishable key and no service-role key, and its runtime identity cannot read the service-role secret

### Requirement: Scale to zero with a bounded ceiling
Each hosted service SHALL run no instances while idle. Each SHALL also cap its number of concurrent instances, so traffic cannot raise compute cost without limit. The demo service's cap SHALL be no higher than the owner service's.

#### Scenario: Idle service
- **WHEN** no request has arrived at a service for the platform's idle period
- **THEN** no instance of that service is running and no compute is billed for it, and the next request starts an instance

#### Scenario: Burst of requests
- **WHEN** more requests arrive at a service than its capped instances can serve
- **THEN** extra requests queue or are rejected by the platform rather than starting more instances

### Requirement: Automated deployment from main
Every push to `main` whose CI checks and browser tests pass SHALL be built once and deployed automatically to both the owner service and the demo service. A push whose CI fails SHALL NOT be deployed to either. Each deployed version SHALL be traceable to the commit it was built from. Only this repository's `main` branch SHALL be able to deploy.

#### Scenario: Merge with green CI
- **WHEN** a pull request is merged to `main` and both CI jobs pass on the resulting push
- **THEN** new versions built from the same image and commit are serving the owner URL and the demo URL without any manual step

#### Scenario: CI fails on main
- **WHEN** either CI job fails on a push to `main`
- **THEN** no build or deployment runs, and the previous versions keep serving

#### Scenario: Pull request or fork attempts to deploy
- **WHEN** a workflow runs for a pull request, another branch or a fork
- **THEN** it cannot obtain Google Cloud credentials and cannot deploy

## ADDED Requirements

### Requirement: Public demo service
A second hosted service SHALL run the same image in demo mode and SHALL be reachable by anyone without signing in. It SHALL serve only demo workspaces and SHALL use the same database as the owner service.

#### Scenario: Recruiter opens the demo URL
- **WHEN** someone with no Google sign-in opens the demo URL
- **THEN** the Fit Check page loads in a new demo workspace

#### Scenario: Owner data on the demo URL
- **WHEN** any request reaches the demo service
- **THEN** it cannot read or change the owner workspace

### Requirement: Scheduled demo cleanup
The hosting project SHALL run the demo cleanup at least once an hour as a scheduled job built from the same image. The job SHALL NOT be reachable from the public internet, and only the scheduler's identity SHALL be able to start it.

#### Scenario: Hourly run
- **WHEN** an hour has passed since the last scheduled run
- **THEN** the cleanup job runs and expired demo workspaces are removed

#### Scenario: Scheduled run fails
- **WHEN** a scheduled cleanup run fails
- **THEN** expired workspaces stay unusable to visitors and are removed by the next successful run

#### Scenario: Someone else tries to start the job
- **WHEN** an identity other than the scheduler, or an unauthenticated caller, tries to start the cleanup job
- **THEN** the platform refuses and nothing is removed
