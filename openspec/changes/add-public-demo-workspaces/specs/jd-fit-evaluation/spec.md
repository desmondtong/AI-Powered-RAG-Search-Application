# Spec Delta

## MODIFIED Requirements

### Requirement: All indexed experience sources
The system SHALL evaluate every JD against all eligible active indexed experience sources in the requester's workspace, and no others. The JD-fit request MUST NOT accept a source selection or a workspace selection in this version.

#### Scenario: Evaluation searches all eligible sources
- **WHEN** a user submits a JD for evaluation
- **THEN** retrieval searches all eligible active indexed experience sources in the requester's workspace without a source filter

#### Scenario: Other workspaces are not searched
- **WHEN** a demo visitor submits a JD while other workspaces hold matching indexed evidence
- **THEN** the report cites only passages from the visitor's own workspace

#### Scenario: Request includes a source selection
- **WHEN** a JD-fit request includes a source selection, a workspace id or another unsupported field
- **THEN** the system rejects the request with a validation error and does not run retrieval
