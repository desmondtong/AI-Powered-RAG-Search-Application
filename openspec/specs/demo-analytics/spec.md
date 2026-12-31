# demo-analytics Specification

## Purpose

Shows the owner who opens the public demo, where they came from and how far they get through the workflow, without storing IP addresses or anything else that identifies a visitor.

## Requirements

### Requirement: Visit record per demo visitor
When the demo service creates a new demo workspace for a visitor, the system SHALL create one visit record for it. That includes a workspace created to replace an expired one. The visit record SHALL be kept after the workspace is removed, until the retention period ends. The owner service SHALL never create visit records.

#### Scenario: Visitor opens the demo for the first time
- **WHEN** a person opens a page of the demo service and a new demo workspace is created for them
- **THEN** exactly one visit record exists for that workspace, stamped with the time it was created

#### Scenario: Requests in an existing workspace
- **WHEN** the same visitor opens more pages or calls the API in their existing workspace
- **THEN** no further visit record is created

#### Scenario: Workspace removed by cleanup
- **WHEN** the scheduled cleanup removes an expired demo workspace
- **THEN** its visit record is still available to the owner

#### Scenario: Owner uses the owner service
- **WHEN** the owner uses the owner service
- **THEN** no visit record is created and no demo progress is counted

### Requirement: Visit source
Each visit record SHALL hold the source the visitor came from, taken from the page load that created the workspace:
- the page address's `ref` value when it has one;
- otherwise the referring site's host name, when it is not the demo itself;
- otherwise `direct`.

Referrers from the same known site, including its mobile apps, SHALL be stored under one name. Later requests SHALL NOT change the source.

#### Scenario: Untagged link from another site
- **WHEN** a visitor first opens the demo from a link on `www.linkedin.com` with no `ref` value
- **THEN** the visit's source is `linkedin.com`

#### Scenario: No tag and no referrer
- **WHEN** a visitor first opens the demo from a PDF, an email app or a typed address
- **THEN** the visit's source is `direct`

#### Scenario: Visitor follows a second tagged link
- **WHEN** a visitor whose workspace already exists opens a link with a different `ref` value
- **THEN** the visit keeps the source it was created with

### Requirement: Ref tag format
A `ref` value SHALL be stored in lower case, keeping only letters, digits and hyphens, and at most 40 characters. A value with nothing left after this SHALL be treated as absent.

#### Scenario: Tagged link
- **WHEN** a visitor first opens `/?ref=Grab-SWE`
- **THEN** the visit's source is `grab-swe`

#### Scenario: Malformed tag
- **WHEN** a visitor first opens `/?ref=<script>` with no referrer
- **THEN** the visit's source is `script`, and no other characters from the value are stored

#### Scenario: Tag with nothing usable
- **WHEN** a visitor first opens `/?ref=%%%` with no referrer
- **THEN** the visit's source is `direct`

### Requirement: Visitor device
Each visit record SHALL hold the visitor's device class (phone, tablet or desktop), operating system family and browser family, derived from the user agent of the page load that created the workspace. The full user-agent string SHALL NOT be stored. A detail that cannot be determined SHALL be stored as `unknown`.

#### Scenario: iPhone visitor
- **WHEN** a visitor on an iPhone using Safari opens the demo for the first time
- **THEN** the visit shows device `phone`, operating system `iOS` and browser `Safari`

#### Scenario: Unrecognized user agent
- **WHEN** a visitor's user agent matches no known device, system or browser
- **THEN** the visit is recorded with `unknown` for each detail it could not determine

### Requirement: Visitor location without stored IP addresses
Each visit record SHALL hold the visitor's country and the name of the network that owns their IP address, looked up with a database held by the service. The system SHALL NOT store the IP address or any identifier that follows the visitor across workspaces, and SHALL NOT send the IP address to any third party. A detail that cannot be determined SHALL be stored as `unknown`.

#### Scenario: Visitor on a Singapore mobile network
- **WHEN** a visitor with a Singapore mobile IP address opens the demo for the first time
- **THEN** the visit shows country `SG` and the mobile network's owner name

#### Scenario: IP lookup data unavailable
- **WHEN** the service has no IP lookup database
- **THEN** the visit is still recorded, with country and network `unknown`

#### Scenario: Stored data reviewed
- **WHEN** the visit records are inspected directly in the database
- **THEN** no IP address or full user-agent string appears in them

### Requirement: Workflow progress per visit
Each visit record SHALL count, for its workspace:
- uploads of the offered sample file, and uploads of any other file;
- parse runs and index runs;
- fit checks, and fit checks run after the workspace's first index run.

It SHALL record the times of the first fit check and the latest counted action. Seeding the sample profile SHALL NOT count.

#### Scenario: Visitor runs a fit check on the sample profile
- **WHEN** a visitor runs a fit check in a newly seeded workspace
- **THEN** the visit's fit check count is 1, its count of fit checks after an index is 0, and its upload counts are 0

#### Scenario: Visitor tests their own file
- **WHEN** a visitor uploads their own file, parses and indexes it, then runs a fit check
- **THEN** the visit shows 1 own upload, 1 parse run, 1 index run and 1 fit check after an index

#### Scenario: Visitor uses the sample file
- **WHEN** a visitor uploads the offered sample file
- **THEN** the visit's sample upload count increases and its own upload count does not

### Requirement: Refusals and errors per visit
Each visit record SHALL count the visitor's requests refused by a workspace quota, those refused by the global daily cap, and server errors in their upload, extraction, parse, index and fit-check requests. A refused request SHALL NOT count as the action it asked for.

#### Scenario: Visitor hits a limit
- **WHEN** a visitor's fit check is refused because their workspace quota is used up
- **THEN** the visit's quota refusal count increases and its fit check count does not

#### Scenario: Daily cap reached
- **WHEN** a visitor's parse is refused because the global daily cap is reached
- **THEN** the visit's cap refusal count increases

#### Scenario: A step fails on the server
- **WHEN** a visitor's parse request ends with a server error
- **THEN** the visit's error count increases

### Requirement: Refused sign-ins
The system SHALL count, per day, the times a person's page load on the demo service could not start an anonymous session. Requests that are not allowed to start a session (automated agents, API calls, prefetches) SHALL NOT be counted.

#### Scenario: Sign-in limit reached
- **WHEN** a person opens the demo and the anonymous sign-in is refused by the authentication service
- **THEN** that day's refused sign-in count increases by one, and the person sees the demo without a workspace as before

#### Scenario: Link preview bot
- **WHEN** a link preview bot fetches the demo page
- **THEN** the refused sign-in count does not change

### Requirement: Test visits
A visit whose source starts with `test` SHALL be treated as a test visit. Test visits SHALL be left out of every total, funnel and source table on the activity page. They SHALL still be listed among the latest visits, marked as tests.

#### Scenario: Owner checks the demo
- **WHEN** the owner opens `/?ref=test` in a fresh browser and runs a fit check
- **THEN** the activity page's totals do not include that visit, and the latest visits list shows it marked as a test

### Requirement: Demo activity page
The owner service SHALL provide a Demo activity page, reachable from the account menu, that covers a chosen range of 7, 30 or 90 days (30 by default). The page SHALL credit the IP lookup data's provider and SHALL show an empty state when the range has no visits. The demo service SHALL NOT serve the page or its data.

#### Scenario: Owner changes the range
- **WHEN** the owner selects 7 days
- **THEN** every total, table and funnel figure covers only the last 7 days

#### Scenario: Demo visitor asks for the page
- **WHEN** anyone requests the activity page or its data from the demo service
- **THEN** the request is refused with not found and no visit data is returned

#### Scenario: No visits yet
- **WHEN** the owner opens the page and there are no visits in the range
- **THEN** the page says there are no demo visits in that range and shows zero for the health counts

### Requirement: Activity page usage figures
For the chosen range, the activity page SHALL show:
- **Totals:** visitors, those who ran a fit check, those who uploaded their own file, and refused sign-ins.
- **Visits by source:** visitors, fit-check visitors, own-file visitors and the latest visit, for each source.
- **Progress funnel:** visitors who opened the demo, ran a fit check, uploaded a file, ran an index, and ran a fit check after an index.

#### Scenario: Owner opens the page
- **WHEN** the owner opens the Demo activity page with the default range
- **THEN** the last 30 days' totals, source table and funnel are shown

### Requirement: Activity page latest visits
The activity page SHALL list the 20 most recent visits with their time, source, device, operating system, browser, country, network and the furthest workflow step the visitor reached.

#### Scenario: Visitor progress shown
- **WHEN** a visitor in the range uploaded and indexed their own file but ran no fit check afterwards
- **THEN** the latest visits list shows their furthest step as indexed

### Requirement: Activity page health figures
The activity page SHALL show the refused sign-ins, quota refusals, daily-cap refusals and errors in the chosen range, today's demo model calls against the daily cap, and the storage used by live demo workspaces against the plan's storage limit.

#### Scenario: Visitors were turned away
- **WHEN** three page loads in the range could not start a session and one visitor hit a quota
- **THEN** the health figures show 3 refused sign-ins and 1 quota refusal

#### Scenario: Model calls today
- **WHEN** demo visitors have made 12 model calls today and the daily cap is 300
- **THEN** the health figures show 12 of 300

### Requirement: Visit retention
The scheduled cleanup SHALL delete visit records and daily refusal counts older than 365 days. Nothing else SHALL delete visit records.

#### Scenario: Old visit
- **WHEN** the scheduled cleanup runs and a visit record was created more than 365 days earlier
- **THEN** that record is deleted

#### Scenario: Recent visit
- **WHEN** the scheduled cleanup runs and a visit record is 30 days old
- **THEN** that record is kept

### Requirement: Tailoring runs per visit
Each visit record SHALL count the tailoring runs started in its workspace, apart from fit checks. Refused runs SHALL count as quota or cap refusals and not as runs, and server errors in tailoring requests SHALL count as errors. Visits recorded before this count existed SHALL show zero.

#### Scenario: Visitor drafts bullets
- **WHEN** a visitor runs one fit check and then drafts bullets once
- **THEN** the visit shows 1 fit check and 1 tailoring run

#### Scenario: Run is refused
- **WHEN** a visitor's tailoring request is refused by the workspace limit
- **THEN** the quota refusal count increases and the tailoring count does not
