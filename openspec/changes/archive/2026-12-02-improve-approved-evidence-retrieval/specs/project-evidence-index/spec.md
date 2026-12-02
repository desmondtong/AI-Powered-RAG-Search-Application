## ADDED Requirements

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
