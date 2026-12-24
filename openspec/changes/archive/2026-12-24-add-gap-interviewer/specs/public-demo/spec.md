# Spec Delta

## MODIFIED Requirements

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
