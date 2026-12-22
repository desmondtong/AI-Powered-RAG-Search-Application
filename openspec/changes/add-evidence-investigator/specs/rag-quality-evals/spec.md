# Spec Delta

## ADDED Requirements

### Requirement: Investigation fixtures
The fixtures SHALL include synthetic requirements whose conditions must hold for the same work, count across jobs, or refer to the most recent role, with expected anchors and labels. They SHALL include simple control requirements, and at least a third SHALL be traps whose expected label is not strong. Some fixtures SHALL be marked held out.

#### Scenario: Fixture set is loaded
- **WHEN** the fixtures are validated
- **THEN** each condition kind, simple controls and traps are present, and held-out fixtures are identified

#### Scenario: Trap requirement
- **WHEN** a fixture shows a migration on one system and on-call work on another, and the requirement needs both on the same system
- **THEN** its expected labels exclude strong

### Requirement: Results by fixture group
Live reports and comparisons SHALL show label agreement separately for existing fixtures, investigation fixtures and held-out investigation fixtures, as well as in aggregate.

#### Scenario: Candidate gains only on investigation fixtures
- **WHEN** a candidate raises label agreement on investigation fixtures and lowers it on existing ones
- **THEN** the comparison shows both changes and flags the regression

### Requirement: Investigation measures
Evaluation SHALL record, per report and in aggregate, requirements investigated, labels raised, lowered and confirmed, whether each change moved toward or away from the expected label, first passes kept, tool calls, rejected submissions, model calls, tokens and duration.

#### Scenario: Investigation makes a label worse
- **WHEN** a requirement expected to be partial is first labelled partial and is labelled strong after investigation
- **THEN** the report counts a change away from the expected label and names the requirement

#### Scenario: Investigator is off
- **WHEN** a run has investigation disabled
- **THEN** model calls, tokens and duration are still reported and every investigation count is zero

### Requirement: Scripted offline investigations
Deterministic evaluation SHALL run the real investigation control flow with scripted model turns and scripted search, without network access, and SHALL label its investigation measures as harness checks.

#### Scenario: Offline run includes an investigation
- **WHEN** the deterministic evaluation runs a fixture with scripted investigation turns
- **THEN** the investigation runs to its scripted outcome and repeated runs produce identical reports

### Requirement: Retained investigation histories
Live runs over synthetic fixtures SHALL save each investigation's full message and tool history in the run directory, so a changed label can be explained without new model calls.

#### Scenario: Changed label is reviewed
- **WHEN** an operator reviews a requirement whose label changed in a saved run
- **THEN** the run directory shows every lookup, result and submission that led to it
