# Spec Delta

## MODIFIED Requirements

### Requirement: Private source retention
The system SHALL retain the original experience file privately and expose it only to requests acting in the workspace that owns it: through the trusted personal-tool access boundary for the owner workspace, or through the visitor's own verified session for a demo workspace. It SHALL NOT publish permanent public file URLs or expose service-role credentials to the browser.

#### Scenario: Original file is opened
- **WHEN** the user opens or downloads an experience source through the personal tool
- **THEN** the server authorizes the request at the private deployment boundary and returns the requested source without making its storage object public

#### Scenario: Demo visitor opens their own file
- **WHEN** a demo visitor downloads a source they uploaded in their workspace
- **THEN** the server returns it through the visitor's session without making its storage object public

#### Scenario: Demo visitor requests another workspace's file
- **WHEN** a demo visitor requests the file of a source in any other workspace
- **THEN** the server answers as if the source does not exist and returns no file

### Requirement: Idempotent upload and indexing retries
The system SHALL resolve byte-identical repeated uploads within the same workspace to the existing source in that workspace. Publication retry success SHALL require the requested revision to remain both current active and latest approved, with a valid indexing lease and matching publication parameters and live evidence. Outdated indexing requests SHALL be rejected even if previously published. Explicit reparsing SHALL create a new reviewable revision rather than overwrite approval.

#### Scenario: Upload is retried after response loss
- **WHEN** the same file bytes are uploaded again in the same workspace
- **THEN** the system returns the existing source and its recoverable workflow state rather than creating duplicate sources or evidence

#### Scenario: Same bytes uploaded in another workspace
- **WHEN** file bytes already uploaded in one workspace are uploaded in a different workspace
- **THEN** the system creates a new source in the uploading workspace and does not return or reveal the other workspace's source

#### Scenario: Publication response is lost
- **WHEN** a revision's publication committed but its response was lost, and a retry obtains a new valid indexing lease while that revision remains current active and latest approved with matching publication parameters and live evidence
- **THEN** the system returns `status: indexed` and `already_published: true` without regenerating embeddings, requiring cleared staging, or duplicating or recreating parents or children

#### Scenario: Previously published revision is retried after a newer approval
- **WHEN** R1 published successfully and remains active, R2 is now the latest approved candidate, and an R1 indexing request is retried with an otherwise valid lease and matching parameters
- **THEN** the system rejects R1 as outdated without a publication-success response, leaves R1 active and searchable, and preserves R2's candidate identity and prepared work

#### Scenario: Previously published revision is retried after replacement
- **WHEN** R2 has successfully replaced R1 and an R1 indexing request is retried with an otherwise valid lease
- **THEN** the system rejects R1 as outdated, keeps R2 active, and does not recreate R1's removed live mappings, parents, or children or return historical-success acknowledgement
