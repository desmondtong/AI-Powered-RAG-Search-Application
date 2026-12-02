## ADDED Requirements

### Requirement: Evidence loss by pipeline stage
Live and deterministic evaluation SHALL record, for every expected anchor, its rank in the requirement's fused search results at a configurable depth (default 30) with its vector and keyword ranks, whether its experience was selected, and whether its passage reached the classification request. Each measure is reported per requirement and in aggregate.

#### Scenario: Anchor ranked below the selection
- **WHEN** an expected anchor ranks 12th and its experience is not among the selected experiences
- **THEN** the report counts it as retrieved at depth 30 but not selected, naming the requirement and rank

#### Scenario: Anchor reached through its experience
- **WHEN** an anchor is not in the search results but another passage of its experience is, and the experience is sent whole
- **THEN** the report counts the anchor as reached the judge through expansion

#### Scenario: Anchor trimmed by the budget
- **WHEN** an anchor's experience is selected but the anchor is dropped by the context budget
- **THEN** the report counts it as selected but not reaching the judge

#### Scenario: Deterministic run
- **WHEN** the deterministic evaluation runs with scripted search results
- **THEN** all measures are computed and labelled as harness checks over scripted inputs

### Requirement: Expected fit label agreement
Each fixture requirement SHALL carry a non-empty set of expected fit labels. Evaluation SHALL report the share of requirements whose assessed label is in its expected set, per fixture and in aggregate.

#### Scenario: Label within the expected set
- **WHEN** a requirement expecting strong or partial is assessed partial
- **THEN** it counts as agreeing

#### Scenario: Label outside the expected set
- **WHEN** a requirement expecting missing is assessed strong
- **THEN** it counts as disagreeing, and the report names the requirement with its expected and assessed labels

### Requirement: Whole-library ceiling run
Evaluation SHALL offer a ceiling mode that sends every approved passage of the evaluated sources, grouped by experience, to the same classification prompt and batches with no search and no context budget, and reports the same measures as a normal run. Ceiling mode SHALL exist only in the evaluation harness and SHALL be labelled as a ceiling in reports.

#### Scenario: Ceiling compared with retrieval
- **WHEN** a normal run and a ceiling run use the same sources, fixtures and models
- **THEN** `eval:compare` shows each measure for both runs side by side

#### Scenario: Production path unaffected
- **WHEN** Fit Check runs outside the evaluation harness
- **THEN** no ceiling mode is reachable

### Requirement: Retrieval stress fixtures and scale library
The fixtures SHALL include synthetic requirements of each stress kind, each with expected anchors and expected labels:
- exact tool or platform terms among semantically similar passages
- paraphrases sharing no key terms with the evidence
- years with a skill across overlapping, ongoing and imprecise periods
- a degree backed by an education experience

They SHALL include a synthetic scale library of about 200 evidence items across several documents with near-duplicate distractors.

#### Scenario: Fixture set is loaded
- **WHEN** the fixtures are validated
- **THEN** at least one requirement of each stress kind is present, each with expected anchors and expected labels

#### Scenario: Scale library is seeded
- **WHEN** the scale library is seeded for a live run
- **THEN** its sources use the `rag-eval__` prefix, appear in the manifest and are removed by teardown
