## ADDED Requirements

### Requirement: Retrieval depth comparison
Live retrieval evaluation SHALL report retrieval recall at the production retrieval depth and at a configurable wider depth (default 30), per requirement and in aggregate, so ranking losses can be told apart from search misses.

#### Scenario: Expected passage is found only below the production depth
- **WHEN** an expected anchor is returned at rank 12 for its requirement
- **THEN** the report counts it as a miss at the production depth and a hit at the wider depth, and names the requirement and rank

#### Scenario: Expected passage is not found at either depth
- **WHEN** an expected anchor is not returned within the wider depth
- **THEN** the report records a retrieval miss at both depths for that requirement

#### Scenario: Deterministic run
- **WHEN** the deterministic evaluation runs with scripted search results
- **THEN** both depth metrics are computed and labelled as harness checks over scripted inputs

### Requirement: Exact-term and paraphrase fixtures
The evaluation fixtures SHALL include requirements that name exact tool, platform or product terms appearing in the synthetic experience text, and requirements that paraphrase experience without sharing its key terms, each with expected evidence anchors.

#### Scenario: Fixture set is loaded
- **WHEN** the retrieval fixtures are validated
- **THEN** at least one exact-term requirement and one paraphrase requirement with expected anchors are present
