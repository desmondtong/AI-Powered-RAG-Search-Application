# Spec Delta

## MODIFIED Requirements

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

#### Scenario: Expired owner conversations
- **WHEN** the job runs and an owner conversation has passed its expiry
- **THEN** the conversation and its saved state are removed, and the owner's sources and evidence are unchanged
