## ADDED Requirements

### Requirement: Hybrid lexical and semantic search
Approved evidence search SHALL combine full-text matching over each child chunk's embedding text with vector similarity, fusing the two rankings by reciprocal rank, while keeping the existing approved, active and indexed eligibility rules and result lineage unchanged.

#### Scenario: Requirement names an exact term
- **WHEN** a query names a tool that appears verbatim in one child chunk but is semantically close to many others
- **THEN** the chunk containing the term is ranked within the production depth

#### Scenario: Query shares no terms with the evidence
- **WHEN** a query paraphrases evidence without sharing its key terms
- **THEN** results still include semantically similar chunks from vector search

#### Scenario: Ineligible revision contains the term
- **WHEN** only a draft, superseded or deleted revision contains the matching term
- **THEN** that revision's chunks are not returned
