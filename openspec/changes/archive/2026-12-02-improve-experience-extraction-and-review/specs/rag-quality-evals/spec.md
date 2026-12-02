## MODIFIED Requirements

### Requirement: Version and provenance diagnostics
The system SHALL record fixture schema and runner versions, JD-fit diagnostics (model, prompt, validation versions), and the configuration versions of every cited revision's export (parser, prompt, model, chunking, embedding) in each report.

#### Scenario: Evaluation report is generated
- **WHEN** an evaluation completes
- **THEN** the report includes version and provenance metadata sufficient to compare later runs and to attribute changes to JD-fit, ingestion, or fixtures

#### Scenario: Run is traced to exact code and models
- **WHEN** any evaluation run completes
- **THEN** the report also records the git commit hash, whether the working tree had uncommitted changes, and, for every live model call, the configured model name and the model version the provider reported

#### Scenario: Decision run uses a moving model alias
- **WHEN** a run is marked as a decision run and a configured model name is an alias the provider may repoint, such as one ending in `-latest`
- **THEN** the run refuses to start and names the setting to pin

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

#### Scenario: Pipeline output predates block dispositions
- **WHEN** the scorer receives a draft without block dispositions
- **THEN** expected structural blocks left unassigned are counted as structural, expected content blocks left unassigned are counted as missed, and the run is still scored

### Requirement: Repeated live runs
Live evaluations SHALL accept a repeat count and run every fixture that many times under one run identity, reporting each metric's minimum, median and maximum per fixture and in aggregate alongside each individual run.

#### Scenario: Three repeats are requested
- **WHEN** a live evaluation runs with a repeat count of 3
- **THEN** the report holds three per-fixture results and, for each metric, the minimum, median and maximum across them

### Requirement: Retained evaluation runs
Each evaluation run SHALL be saved as one directory named by run identity, containing the summary report and the raw per-case outputs (model responses, parsed drafts, retrieved hits and generated reports). Runs over synthetic fixtures MAY be committed. Runs over a user's own documents SHALL be written only under a git-ignored path and SHALL NOT be committed.

#### Scenario: Synthetic run is saved
- **WHEN** a parse coverage or live evaluation over synthetic fixtures completes
- **THEN** its directory contains the summary in JSON and Markdown and the raw outputs needed to re-score it without new model calls

#### Scenario: Run over the user's documents is saved
- **WHEN** the parse coverage evaluation runs against the user's own documents
- **THEN** its directory is written under the git-ignored evaluation path, and its summary reports counts and block positions without document text

### Requirement: Run comparison report
The system SHALL compare a baseline run with a candidate run of the same evaluation type and report, per metric and fixture, both value ranges and the direction of change, flagging every metric that got worse even when the overall status passes. Runs with different fixture or scorer versions SHALL be reported as not comparable.

#### Scenario: Candidate improves one metric and regresses another
- **WHEN** a candidate lowers missed content blocks but also lowers retrieval recall for one fixture
- **THEN** the comparison shows both changes and flags the retrieval recall regression for that fixture

#### Scenario: Fixture versions differ
- **WHEN** the baseline and candidate runs used different fixture versions
- **THEN** the comparison reports them as not comparable and shows no metric deltas
