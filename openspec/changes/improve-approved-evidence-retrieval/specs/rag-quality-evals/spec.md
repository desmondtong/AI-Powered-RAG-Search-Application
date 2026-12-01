## ADDED Requirements

### Requirement: Evidence loss by pipeline stage
Live and deterministic evaluation SHALL record, for every expected evidence anchor, its rank in its requirement's search results at a configurable wider depth (default 30). They SHALL report recall at the production depth, recall at the wider depth, and the share of anchors present in the evidence context sent to the fit judge under production settings. Each is reported per requirement and in aggregate.

#### Scenario: Anchor found only below the production depth
- **WHEN** an expected anchor is ranked 12th for its requirement
- **THEN** the report counts a miss at the production depth and a hit at the wider depth, and names the requirement and rank

#### Scenario: Anchor retrieved but trimmed from the context
- **WHEN** an anchor is within the production depth but is dropped by the context character budget
- **THEN** the report counts it as retrieved but not reaching the judge

#### Scenario: Anchor not found at either depth
- **WHEN** an expected anchor is not returned within the wider depth
- **THEN** the report records a retrieval miss at both depths and as not reaching the judge

#### Scenario: Deterministic run
- **WHEN** the deterministic evaluation runs with scripted search results
- **THEN** all three measures are computed and labelled as harness checks over scripted inputs

### Requirement: Expected fit label agreement
Each fixture requirement SHALL carry a non-empty set of expected fit labels. Evaluation SHALL report the share of requirements whose assessed label is in its expected set, per fixture and in aggregate.

#### Scenario: Label within the expected set
- **WHEN** a requirement expecting strong or partial is assessed partial
- **THEN** it counts as agreeing

#### Scenario: Label outside the expected set
- **WHEN** a requirement expecting missing is assessed strong
- **THEN** it counts as disagreeing, and the report names the requirement with its expected and assessed labels

### Requirement: Full-corpus ceiling run
Evaluation SHALL offer a ceiling mode. It replaces search with every approved passage of the evaluated corpus in a fixed order and applies no context trim, then reports the same label and citation measures as a normal run. Ceiling mode SHALL exist only in the evaluation harness and SHALL be labelled as a ceiling in reports.

#### Scenario: Ceiling compared with production retrieval
- **WHEN** a normal run and a ceiling run use the same corpus, fixtures and models
- **THEN** `eval:compare` shows each measure for both runs side by side

#### Scenario: Production path unaffected
- **WHEN** Fit Check runs outside the evaluation harness
- **THEN** no ceiling mode is reachable

### Requirement: Retrieval stress fixtures and scale corpus
The fixtures SHALL include:
- requirements naming exact tool or platform terms among semantically similar passages
- requirements paraphrasing evidence without shared key terms
- aggregate requirements: years with a skill across overlapping periods, and a degree backed by an education experience

They SHALL also include a synthetic scale corpus of about 200 evidence items across several documents, with near-duplicate distractors. All fixture text SHALL be synthetic.

#### Scenario: Fixture set is loaded
- **WHEN** the fixtures are validated
- **THEN** at least one requirement of each stress kind is present, each with expected anchors and expected labels

#### Scenario: Scale corpus is seeded
- **WHEN** the scale corpus is seeded for a live run
- **THEN** its sources use the `rag-eval__` prefix, appear in the manifest and are removed by teardown

### Requirement: Private real-corpus retrieval run
Live evaluation SHALL accept a private directory holding a JD and expected evidence logical IDs with expected labels per requirement. It runs against the owner's approved sources, and writes output only under the ignored `.rag-eval/private/`. Summaries contain counts, ranks and IDs, but no document or JD text.

#### Scenario: Private run written
- **WHEN** a private retrieval run completes
- **THEN** its run directory is under `.rag-eval/private/runs/`, and its summary has no passage or JD text

#### Scenario: Seeded sources present
- **WHEN** seeded `rag-eval__` sources exist in the project at the start of a private run
- **THEN** the run refuses to start and names the teardown command
