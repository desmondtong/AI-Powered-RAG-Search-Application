# workspace-isolation Specification

## Purpose

Keeps each tenant's experience and evidence data apart. Every source, revision, passage and stored file belongs to exactly one workspace, and no request can read or change another workspace's data.

## Requirements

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

### Requirement: Workspace kinds
The system SHALL distinguish an `owner` workspace holding the owner's data, `demo` workspaces created for anonymous visitors, a `template` workspace holding the sample data that seeds demo workspaces, and `eval` workspaces used by evaluation runs. Only demo and eval workspaces SHALL expire.

#### Scenario: Existing data after the migration
- **WHEN** the migration runs on a database that already holds the owner's experiences
- **THEN** every existing record belongs to the single owner workspace, and owner search results are unchanged

#### Scenario: Expiry is applied
- **WHEN** the cleanup runs
- **THEN** it considers only expired demo and eval workspaces and never removes the owner or template workspace

### Requirement: Requests act within one workspace
Every experience and fit-check request SHALL act within exactly one workspace. The server determines that workspace from the deployment mode and the request's verified session, never from a value the client sends.

#### Scenario: Listing experiences
- **WHEN** a requester lists experiences
- **THEN** the response contains only sources in the requester's workspace

#### Scenario: Client names another workspace
- **WHEN** a request body, query string or header names a workspace id
- **THEN** the server ignores it and acts within the workspace from the deployment mode or session

### Requirement: Records in other workspaces are not found
A request that names a source, revision or file in another workspace SHALL be answered as if the record does not exist. The response SHALL NOT reveal that the record exists elsewhere.

#### Scenario: Opening another workspace's source
- **WHEN** visitor A requests the source id of a source in visitor B's workspace, to read, download, edit, approve, index or delete it
- **THEN** the server answers with the same not-found response it gives for an unknown id, and B's source is unchanged

### Requirement: Search is confined to the workspace
Approved evidence search, both vector and hybrid, and approved passage reads SHALL return only passages from the requester's workspace. A workspace with no indexed sources SHALL get no passages, never passages from other workspaces.

#### Scenario: Two workspaces with similar evidence
- **WHEN** workspaces A and B both hold indexed evidence that matches a query, and A runs the query
- **THEN** every returned passage belongs to A

#### Scenario: Empty workspace searches
- **WHEN** a workspace with no indexed sources runs a fit check
- **THEN** every requirement is reported without evidence, and no passage from another workspace appears

### Requirement: Database-enforced isolation for visitor sessions
For requests made with a visitor's session, the database SHALL refuse to return or change rows and stored files outside the visitor's workspace, even when the query itself applies no workspace filter.

#### Scenario: Unfiltered query under a visitor session
- **WHEN** a query on any experience or evidence table runs with visitor A's session and no workspace condition
- **THEN** it returns only A's rows

#### Scenario: Visitor session reads storage directly
- **WHEN** visitor A's session asks storage for an object under visitor B's workspace prefix
- **THEN** storage refuses the request

### Requirement: Uniqueness within a workspace
Rules that make a record unique, such as one live source per file content or per storage path, SHALL apply within a workspace. The same file in two workspaces SHALL be two independent sources.

#### Scenario: Same file in two workspaces
- **WHEN** visitors A and B upload byte-identical files
- **THEN** each gets their own source in their own workspace, and neither upload is treated as a duplicate of the other

### Requirement: Workspace removal is complete
Removing a workspace SHALL remove every record and stored file that belongs to it and nothing that belongs to another workspace.

#### Scenario: Demo workspace removed
- **WHEN** an expired demo workspace is removed
- **THEN** none of its sources, revisions, passages, chunks, staging rows or stored files remain, and every other workspace's data is unchanged

#### Scenario: Workspace with conversations is removed
- **WHEN** an expired demo workspace with an unfinished interview is removed
- **THEN** the interview, its answers and its saved state are gone, and other workspaces' conversations are unchanged
