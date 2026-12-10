## ADDED Requirements

### Requirement: New version of a source file
The API SHALL accept a new file for an existing source at `POST /api/experiences/[id]/version`, with the same validation and limits as upload. The source SHALL keep its ID and its latest approved and active revisions, take the new file, and return to `uploaded`, so its indexed version stays searchable until a revision from the new file is published. The swap SHALL be atomic and SHALL NOT run during an execution lease.

#### Scenario: Indexed source takes a new version
- **WHEN** a new, different file is posted for an indexed source
- **THEN** the response returns the same source ID with status `uploaded` and the new file's name, type, size and hash, the source's active revision is unchanged and still returned by approved search, and no second source exists for the new file

#### Scenario: New version is published
- **WHEN** a revision parsed from the new file is approved and indexed
- **THEN** the publication replaces the source's active revision through the existing fenced publication, and search returns only the new revision's evidence for that source

#### Scenario: Same bytes
- **WHEN** the posted file's bytes equal the source's current file
- **THEN** the request is rejected with `409 same-file` and nothing changes

#### Scenario: Bytes belong to another source
- **WHEN** the posted file's bytes equal another live source's file
- **THEN** the request is rejected with `409 duplicate-source` naming that source, and nothing changes

#### Scenario: Work is running
- **WHEN** the source holds a live execution lease or is `indexing`, `deleted` or `cleanup-pending`
- **THEN** the request is rejected with `409 source-busy` and nothing changes

#### Scenario: Source changed during the request
- **WHEN** the source's file or lease changes between the read and the swap
- **THEN** the request is rejected with `409 source-changed`, the newly stored object is removed, and the source is unchanged

#### Scenario: Old file is removed
- **WHEN** the swap succeeds
- **THEN** the previous file's storage object is removed, and a failure to remove it does not fail the request
