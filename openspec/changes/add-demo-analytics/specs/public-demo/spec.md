## MODIFIED Requirements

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
