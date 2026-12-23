# Spec Delta

## MODIFIED Requirements

### Requirement: Every record belongs to one workspace
Every experience source, extraction, revision, parent passage, child chunk, revision mapping, indexing staging row, stored source file, saved agent conversation and its saved state SHALL belong to exactly one workspace. A record derived from another SHALL belong to the same workspace as the record it came from.

#### Scenario: Record created through the pipeline
- **WHEN** a visitor uploads a file and it is extracted, parsed, approved and indexed
- **THEN** the source, its extraction, its revisions, its passages and chunks, and its stored file all carry the visitor's workspace

#### Scenario: Child record in another workspace
- **WHEN** a write would link a record to a parent record in a different workspace
- **THEN** the database rejects the write and nothing is stored

#### Scenario: Conversation is saved
- **WHEN** a visitor starts an interview and answers a question
- **THEN** the conversation and every saved step of it carry the visitor's workspace

### Requirement: Workspace removal is complete
Removing a workspace SHALL remove every record and stored file that belongs to it and nothing that belongs to another workspace.

#### Scenario: Demo workspace removed
- **WHEN** an expired demo workspace is removed
- **THEN** none of its sources, revisions, passages, chunks, staging rows or stored files remain, and every other workspace's data is unchanged

#### Scenario: Workspace with conversations is removed
- **WHEN** an expired demo workspace with an unfinished interview is removed
- **THEN** the interview, its answers and its saved state are gone, and other workspaces' conversations are unchanged
