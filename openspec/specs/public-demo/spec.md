# public-demo Specification

## Purpose

Lets anyone try the whole JD Fit Check workflow on a public demo service, in a private, temporary workspace seeded with sample data. Cost stays bounded, and the owner's data is never exposed.

## Requirements

### Requirement: Anonymous visitor workspace
When a person first opens a page of the demo service, the system SHALL create an anonymous session and a new demo workspace without asking them to sign in. Only a page load by a person's browser SHALL start a session: API calls, client navigations, prefetches, probes, link previews and crawlers without a session SHALL get no workspace and SHALL be refused. Later requests from the same browser session SHALL use the same workspace until it expires.

#### Scenario: First visit
- **WHEN** a visitor with no demo session opens any page of the demo service
- **THEN** the page loads without a sign-in step, and the visitor has a new, seeded demo workspace

#### Scenario: Requests that are not a page load
- **WHEN** an API call, a `HEAD` probe or a link-preview bot reaches the demo service with no demo session
- **THEN** no session or workspace is created, and the API call is refused as having no demo session

#### Scenario: Requests before the cookie is set
- **WHEN** a first page load and several API calls arrive together, before any response has set the session cookie
- **THEN** exactly one workspace is created

#### Scenario: Returning visit
- **WHEN** the same browser returns before its workspace expires
- **THEN** the visitor sees the sources, drafts and approvals they made earlier

#### Scenario: Different browser
- **WHEN** a visitor opens the demo in another browser or after clearing cookies
- **THEN** they get a new workspace and cannot reach the earlier one

### Requirement: Demo session cookie
The demo session SHALL be carried in cookies that page scripts cannot read, that are sent only over HTTPS in production, and that other sites cannot cause the browser to send. A forged or tampered session SHALL be refused.

#### Scenario: Tampered session
- **WHEN** a request carries a session cookie that fails verification
- **THEN** the server does not act on any existing workspace; a page load starts a new anonymous session, and any other request is refused

### Requirement: Seeded sample workspace
Each new demo workspace SHALL contain a copy of the sample experience data, already approved and indexed, so a fit check returns cited evidence on the first try. The sample data SHALL describe a fictional person and contain none of the owner's data.

#### Scenario: Fit check right after arriving
- **WHEN** a new visitor submits a JD on the Fit Check page
- **THEN** the report cites passages from the sample experience in the visitor's workspace

#### Scenario: Visitor edits the sample
- **WHEN** a visitor creates a new version of, or deletes, the sample experience
- **THEN** only their copy changes, and later visitors still receive the original sample

#### Scenario: Seeding does not call the model
- **WHEN** a demo workspace is seeded
- **THEN** no extraction, parsing or embedding call is made for the sample data

### Requirement: Sample file for the full pipeline
The demo upload screen SHALL offer a sample file that the visitor can run through extraction, parsing, review, approval and indexing without supplying a document of their own.

#### Scenario: Visitor uses the sample file
- **WHEN** a visitor chooses the sample file on the upload screen
- **THEN** it is uploaded into their workspace and moves through the same pipeline as any uploaded file

### Requirement: Full workflow in the demo
Within their own workspace, a visitor SHALL be able to upload, extract, parse, review, approve, index, create new versions, delete, download their own files and run fit checks, with the same behavior as the owner service, subject to demo quotas.

#### Scenario: Visitor completes the workflow
- **WHEN** a visitor uploads a file, approves its draft, indexes it, and runs a fit check
- **THEN** the report can cite passages from that file alongside the sample experience

### Requirement: Workspace quotas
The demo service SHALL limit each demo workspace's number of live sources, upload size, extraction and parse runs, indexing runs, fit checks, interviews and interview turns. A request over a limit SHALL be refused before any model call. The refusal SHALL say which limit was reached.

#### Scenario: Source limit reached
- **WHEN** a visitor at the live-source limit uploads another file
- **THEN** the upload is refused with a message naming the limit, and nothing is stored

#### Scenario: Fit check limit reached
- **WHEN** a visitor at the fit-check limit submits a JD
- **THEN** the request is refused with a message naming the limit, and no model is called

#### Scenario: Interview limit reached
- **WHEN** a visitor at the interview limit starts another interview
- **THEN** the request is refused with a message naming the limit, and no model is called

#### Scenario: Turn limit reached
- **WHEN** a visitor's interview has used the turns the demo allows
- **THEN** no further question is asked, and the answers so far can still be saved as notes

### Requirement: Global daily model-call cap
The demo service SHALL stop accepting model-backed requests from all demo workspaces for the rest of the day once a global daily cap is reached. Requests that need no model call SHALL keep working.

#### Scenario: Cap reached
- **WHEN** the global daily cap has been reached and any visitor submits a JD or starts a parse
- **THEN** the request is refused with a message that the demo is at capacity for today, and no model is called

#### Scenario: Browsing at capacity
- **WHEN** the cap has been reached and a visitor opens their experiences or a previous report
- **THEN** those pages still load

#### Scenario: Interview started at capacity
- **WHEN** the cap has been reached and a visitor starts an interview
- **THEN** the request is refused with a message that the demo is at capacity for today, and no model is called

#### Scenario: Cap reached during an interview
- **WHEN** the cap is reached after an interview was started
- **THEN** that interview can be finished, because it was counted when it started

### Requirement: Quotas do not apply to the owner
Workspace quotas and the global demo cap SHALL NOT limit the owner service.

#### Scenario: Owner at demo capacity
- **WHEN** the demo's global cap has been reached and the owner runs a fit check on the owner service
- **THEN** the fit check runs normally

### Requirement: Demo workspace expiry
A demo workspace SHALL expire a fixed period after it is created. After expiry it SHALL no longer be usable. A scheduled cleanup SHALL remove expired workspaces, their records and their stored files, except the workspace's visit record, which holds no workspace content and is kept for the visit retention period.

#### Scenario: Visitor returns after expiry
- **WHEN** a visitor returns after their workspace has expired
- **THEN** they are given a new seeded workspace and told that the previous one expired

#### Scenario: Cleanup runs
- **WHEN** the scheduled cleanup runs
- **THEN** every demo workspace that expired before the run, with all its records and stored files, is removed, and only its visit record remains

#### Scenario: Visitor tries to trigger removal
- **WHEN** any request reaches the demo service
- **THEN** no route it serves can remove another workspace or run the cleanup

### Requirement: Demo notices
Every page of the demo service SHALL show that the visitor is in a temporary demo workspace that only they can see, when it expires, and that anonymous usage stats (device, country and network, without the IP address) are recorded. The upload screen SHALL ask visitors not to upload confidential documents and state that uploaded files are processed by an external AI model.

#### Scenario: Visitor opens the upload screen
- **WHEN** a visitor opens the experience upload screen on the demo service
- **THEN** the demo banner and the upload notice are visible before any file is chosen

#### Scenario: Visitor opens any demo page
- **WHEN** a visitor opens any page of the demo service
- **THEN** the demo banner states that anonymous usage stats are recorded

### Requirement: No owner data in the demo
The demo service SHALL never return or change records in the owner workspace, and SHALL never change the template workspace, through any request. Seeding SHALL only copy template records into the visitor's own workspace.

#### Scenario: Visitor guesses an owner source id
- **WHEN** a visitor requests an owner source id on the demo service
- **THEN** the response is the same not-found response as for any unknown id

### Requirement: Resume tailoring limit in the demo
The demo service SHALL limit each demo workspace's number of tailoring runs, separately from fit checks. Each run SHALL also count once towards the global daily cap. A run over either limit SHALL be refused before any model call, saying which limit was reached. The owner service SHALL NOT be limited.

#### Scenario: Tailoring limit reached
- **WHEN** a visitor who has used all tailoring runs asks for bullets
- **THEN** the request is refused naming that limit, no model is called, and fit checks still work

#### Scenario: Nothing to tailor
- **WHEN** a visitor's request has no usable evidence
- **THEN** no run is used

#### Scenario: Daily cap reached
- **WHEN** the global daily cap has been reached and a visitor asks for bullets
- **THEN** the request is refused with the message that the demo is at capacity for today
