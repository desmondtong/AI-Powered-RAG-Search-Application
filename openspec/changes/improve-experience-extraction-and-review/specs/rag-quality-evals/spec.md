## ADDED Requirements

### Requirement: Parse coverage evaluation
The system SHALL provide an opt-in live evaluation that parses synthetic experience fixtures with the configured parse model and reports, per fixture and in aggregate, content blocks accounted for, content blocks missed, structural blocks, gap-check use, and the parse model, thinking budget and prompt version. Each fixture SHALL label every block with its expected role. The run SHALL NOT write experience, database or Storage state.

#### Scenario: Coverage run completes
- **WHEN** the operator runs the parse coverage evaluation against a fixture whose blocks are labelled content or structural
- **THEN** the report lists each expected content block that ended up unassigned or excluded, the counts per role, and the model, thinking budget and prompt version used

#### Scenario: Two parse configurations are compared
- **WHEN** the evaluation runs once per configured parse model or thinking budget over the same fixtures
- **THEN** the reports carry enough provenance to compare missed-content counts between the configurations

#### Scenario: Fixture reproduces observed document patterns
- **WHEN** the coverage fixtures are loaded
- **THEN** they include synthetic text with label-prefixed paragraphs, goal, scope and reflection sections, a profile with sub-sections that each state an organization and period, an education entry, and a long multi-project file

#### Scenario: Scorer is checked offline
- **WHEN** the deterministic test suite runs
- **THEN** the coverage scorer is exercised over scripted parse output without calling a live model, and its results are labelled as harness checks
