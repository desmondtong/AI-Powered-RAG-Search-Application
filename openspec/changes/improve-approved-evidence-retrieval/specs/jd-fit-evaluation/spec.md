## ADDED Requirements

### Requirement: Candidate reranking
When reranking is enabled, the system SHALL retrieve a wider candidate set per requirement, reorder it with a reranker that reads the requirement and each candidate passage together, and pass only the production number of top candidates to context building. Reranking SHALL share the overall deadline, record its model and version in diagnostics, and fall back to retrieval order if it fails.

#### Scenario: Relevant passage ranked below the cut
- **WHEN** vector search ranks the best passage for a requirement 15th of 30 candidates and the reranker scores it highest
- **THEN** that passage is among the passages sent to fit classification

#### Scenario: Reranker fails or times out
- **WHEN** the reranking call fails or would exceed its deadline share
- **THEN** the first production-depth candidates in retrieval order are used, diagnostics record the fallback, and the report is still produced

#### Scenario: Reranking is disabled
- **WHEN** reranking is not enabled
- **THEN** retrieval depth and ordering are unchanged from the current behavior
