# project-evidence-index Specification

## Purpose

Provides a durable evidence index for project experience documents, separating broad parent context from focused searchable chunks so later JD-fit workflows can retrieve precise evidence and reason with surrounding context.

## Requirements

### Requirement: Parent evidence records
The system SHALL store project experience context as parent evidence records with stable identity, source file metadata, parent text, and structured metadata.

#### Scenario: Parent evidence record is created
- **WHEN** a project experience document is indexed as evidence
- **THEN** the system stores a parent record with a stable identifier, source document metadata, parent text, and metadata for later context expansion

### Requirement: Child evidence chunks
The system SHALL store child evidence chunks as searchable records that belong to exactly one parent evidence record.

#### Scenario: Child chunks reference their parent
- **WHEN** focused evidence chunks are stored for a parent record
- **THEN** each child chunk stores `parent_id`, `child_text`, `embedding_text`, an embedding vector, and metadata

### Requirement: Separate display text from embedding text
The system SHALL preserve the exact evidence text separately from the text used to generate embeddings.

#### Scenario: Searchable context differs from cited evidence
- **WHEN** a child chunk is indexed with contextual headers for retrieval
- **THEN** the system stores those headers in `embedding_text` while preserving the evidence shown to users in `child_text`

### Requirement: Vector search returns evidence chunks
The system SHALL support semantic search over child evidence chunks and return enough identifiers to fetch their parent context.

#### Scenario: Evidence chunk is retrieved
- **WHEN** a semantic query matches a child evidence chunk
- **THEN** the result includes the child chunk data and its parent identifier so downstream flows can expand context

### Requirement: Evidence lifecycle operations
The system SHALL keep parent records and child chunks consistent during listing and deletion operations.

#### Scenario: Evidence record is deleted
- **WHEN** a parent evidence record is deleted
- **THEN** the system also removes or invalidates its child chunks so stale vectors are not returned by evidence search

### Requirement: Keyword search alongside vector search
The index SHALL support keyword matching over the same text used for embeddings, without stemming, and a search that fuses keyword and vector rankings by rank position. Each result SHALL report its vector rank, keyword rank and fused score. Vector-only search SHALL remain available.

#### Scenario: Exact term appears only in a header
- **WHEN** a key term appears in a passage's contextual header but not its citation text
- **THEN** keyword matching finds the passage, and its citation text is unchanged

#### Scenario: Multi-word term
- **WHEN** the key term is "Google Cloud"
- **THEN** keyword matching requires the words as a phrase

#### Scenario: No key terms are given
- **WHEN** a fused search is called with no key terms
- **THEN** results equal the vector ranking, with no keyword rank
