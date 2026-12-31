# rag-quality-evals Specification

## Purpose

Provides repeatable quality evaluations for approved-evidence retrieval and JD-fit reports using versioned synthetic fixtures, revision-anchored source-span ground truth, a deterministic offline mode, a live mode over a seeded synthetic corpus, and thresholded quality reports.

## Requirements

### Requirement: Versioned evaluation fixtures
The system SHALL define versioned fixtures that bind authored synthetic experience text, a job description, expected requirements, expected evidence passages, expected gaps, distractor passages, and thresholds. Fixture experience text SHALL be synthetic; real resumes, personal documents, or internal sources MUST NOT be committed.

#### Scenario: Fixture is loaded
- **WHEN** an evaluation fixture is loaded
- **THEN** the system validates its schema version, fixture ID, JD input, experience text, expected outcomes, distractors, and thresholds before running any evaluation

#### Scenario: Fixture is malformed
- **WHEN** required fixture fields are missing, duplicated, or incompatible with the declared schema version
- **THEN** the evaluation fails before invoking retrieval or report evaluation

#### Scenario: Expected passage is not in the fixture text
- **WHEN** an expected evidence or distractor passage is not an exact substring of the fixture's experience text
- **THEN** the fixture is rejected as invalid ground truth

### Requirement: Revision-anchored ground truth
The system SHALL resolve expected evidence to anchors made of source identity, `revision_id`, `approved_content_hash`, logical IDs, and a retained source span, derived from the retained revision export. Physical vector row IDs, generated summaries, parent headers, and embedding text MUST NOT be accepted as ground truth anchors.

#### Scenario: Expected passage resolves against a retained export
- **WHEN** an expected passage is located in the retained source blocks of a revision export
- **THEN** the evaluator produces an anchor carrying that revision's identity and the passage's source span, and matches JD-fit citations by revision identity and span overlap

#### Scenario: Sibling revisions share logical IDs
- **WHEN** two revisions of the same source share logical IDs and source blocks
- **THEN** the evaluator distinguishes them by `revision_id` and `approved_content_hash`, not by logical IDs alone

#### Scenario: Anchor uses vector row ID
- **WHEN** a fixture or adapter supplies a physical vector row ID as an expected anchor
- **THEN** the anchor is rejected as invalid ground truth

### Requirement: Deterministic offline evaluation
The system SHALL provide a deterministic evaluation mode that runs the accepted JD-fit pipeline with scripted model output and scripted search, without network access, live Gemini calls, Supabase access, or Storage operations.

#### Scenario: Offline evaluation runs
- **WHEN** deterministic evaluation is started with local fixtures
- **THEN** the run completes using fixture data only and produces identical report objects for identical fixture, runner, and contract versions

#### Scenario: External dependency is required
- **WHEN** a deterministic run would require a live model, a database call, or a Storage operation
- **THEN** the run fails with a configuration error instead of performing the operation

#### Scenario: Scripted inputs are labeled
- **WHEN** a deterministic report includes requirement-extraction or retrieval metrics
- **THEN** the report labels those metrics as harness checks over scripted inputs, not as measurements of model or ranking quality

### Requirement: Requirement extraction evaluation
The system SHALL evaluate JD requirement extraction against fixture expectations for expected requirements, must-have versus preferred importance, and unsupported requirements invented from the JD.

#### Scenario: Expected requirement is missing
- **WHEN** JD-fit output contains no requirement matching a fixture-expected requirement
- **THEN** the report records a requirement-extraction miss for that fixture

#### Scenario: Unsupported requirement is invented
- **WHEN** JD-fit output adds a material requirement not supported by the fixture JD
- **THEN** the report records an unsupported extraction finding

### Requirement: Retrieval quality evaluation
The system SHALL evaluate approved-evidence retrieval against expected evidence anchors and distractor anchors, reporting recall, distractor precision, and ingestion coverage as separate findings.

#### Scenario: Expected evidence is retrieved
- **WHEN** retrieval returns a hit whose revision identity and source span match an expected anchor
- **THEN** the report counts that match toward retrieval recall

#### Scenario: Distractor is retrieved
- **WHEN** retrieval returns a hit matching a fixture distractor anchor for a requirement
- **THEN** the report counts that hit against distractor precision for that requirement

#### Scenario: Expected passage was never indexed
- **WHEN** no evidence in the retained revision export covers an expected passage
- **THEN** the report records an ingestion-coverage miss for that passage and does not count it as a retrieval miss

### Requirement: Active-vs-latest revision evaluation
The system SHALL verify that JD-fit evidence and citations carry the active indexed revision's identity when a later revision of the same source is approved but not indexed.

#### Scenario: Latest approved revision is not indexed
- **WHEN** a fixture source has R1 active and indexed and R2 latest approved but not indexed
- **THEN** the evaluator requires every citation for that source to carry R1's `revision_id` and `approved_content_hash`, and records a contract failure for any R2 identity

### Requirement: JD-fit report quality evaluation
The system SHALL evaluate final JD-fit reports for fit-label correctness, cited positive claims, visible gaps, and unsupported positive claims.

#### Scenario: Positive claim has valid citation
- **WHEN** a report marks a requirement as strong or partial fit
- **THEN** the evaluator requires at least one citation on that requirement to match an expected evidence anchor for it

#### Scenario: Missing evidence is presented as matched
- **WHEN** a requirement the fixture expects to be weak or missing is reported as strong or partial
- **THEN** the evaluator records an unsupported positive-claim failure

#### Scenario: Expected gap is visible
- **WHEN** a requirement the fixture expects to be weak or missing appears in the report's gaps with a gap label
- **THEN** the evaluator counts it toward gap visibility

### Requirement: Upstream contract checks
The system SHALL fail an evaluation run on any violation of the accepted upstream contracts it depends on, regardless of aggregate metric results.

#### Scenario: Source selection is offered to JD-fit
- **WHEN** a JD-fit request carrying a source selection is submitted during evaluation
- **THEN** the evaluator requires it to be rejected before retrieval and records a contract failure otherwise

#### Scenario: Retrieval receives a source selection
- **WHEN** the retrieval adapter observes a search call that carries a source selection
- **THEN** the report records a contract failure

#### Scenario: Numeric fit score appears
- **WHEN** a report response contains a numeric fit score field
- **THEN** the report records a contract failure

### Requirement: Thresholded quality reports
The system SHALL produce machine-readable and human-readable quality reports with per-fixture findings, aggregate metrics, configured thresholds, provenance, mode, and pass/fail status.

#### Scenario: Metrics meet thresholds
- **WHEN** all required metrics meet their configured thresholds and no contract failure occurred
- **THEN** the evaluation reports a passing status with fixture and aggregate details

#### Scenario: Metrics fail thresholds
- **WHEN** any required metric falls below threshold or any contract failure occurs
- **THEN** the evaluation reports a failing status naming the metric category, fixture, and requirement involved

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

### Requirement: Live evaluation over a seeded corpus
The system SHALL provide an explicitly opt-in live mode that runs real JD-fit against the seeded synthetic corpus in the allowed test project and marks its report as live, non-deterministic evidence.

#### Scenario: Live mode is enabled
- **WHEN** the operator explicitly enables live evaluation and the configured project matches the allowed project
- **THEN** the system calls the configured model and approved search, resolves anchors from the corpus manifest and revision exports, and marks the report as live

#### Scenario: Live mode is not enabled
- **WHEN** the deterministic eval command runs
- **THEN** the system does not call live model providers, Supabase, or Storage

#### Scenario: Corpus is missing or stale
- **WHEN** live evaluation starts and the corpus manifest is absent, names sources that are no longer active and indexed, or records fixture versions that differ from the current fixtures
- **THEN** the run fails with a configuration error naming the seed command instead of evaluating partial or outdated data

#### Scenario: Corpus is reused
- **WHEN** live evaluation runs against a manifest whose sources are active and indexed and whose fixture versions match
- **THEN** the run evaluates without seeding, deleting, or otherwise writing experience data

### Requirement: Seeded corpus lifecycle
The system SHALL provide separate, explicitly flagged commands that seed synthetic fixture sources through the accepted ingestion workflow, tear down seeded sources, and reset all experience sources, each refusing to run unless the configured project matches the allowed test project.

#### Scenario: Seed runs
- **WHEN** the seed command runs with the live flag against the allowed project and no manifest exists
- **THEN** each fixture source is uploaded, extracted, parsed, approved, and indexed through the accepted ingestion functions, and a local manifest records its source, revision, and content-hash identities together with the fixture versions seeded

#### Scenario: Seed runs over an existing corpus
- **WHEN** the seed command runs while a manifest already exists
- **THEN** it refuses unless an explicit replace option is given, in which case it tears down the manifest sources before seeding

#### Scenario: Active-vs-latest fixture is seeded
- **WHEN** a fixture declares a latest-approved-not-indexed revision
- **THEN** seeding approves and indexes R1, then creates and approves a grounded R2 draft without indexing it, and records both identities in the manifest

#### Scenario: Teardown runs
- **WHEN** the teardown command runs
- **THEN** every source listed in the manifest is deleted through the accepted deletion function and any cleanup-pending result is reported for retry

#### Scenario: Reset runs
- **WHEN** the reset command runs with its own explicit flag against the allowed project
- **THEN** every experience source in the project is deleted through the accepted deletion function and no evidence-index row is touched directly

#### Scenario: Project is not allowed
- **WHEN** any corpus command runs and the configured Supabase project does not match the allowed project reference
- **THEN** the command refuses before any write

### Requirement: Read-only evaluation runner
The evaluation runner SHALL NOT create, approve, index, retry, publish, delete, upload, or otherwise mutate experience, evidence-index, database, or Storage state in any mode. Mutation SHALL occur only in the corpus commands and in the live interview evaluation, which writes only to evaluation workspaces it created.

#### Scenario: Runner executes
- **WHEN** deterministic or live evaluation runs
- **THEN** mutation spies on ingestion, JD-fit, evidence-index, database, and Storage seams observe no calls

#### Scenario: Interview evaluation writes
- **WHEN** the live interview evaluation saves, approves and indexes notes
- **THEN** every write names an evaluation workspace created by that run, and a run pointed at any other workspace is refused before its first write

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

### Requirement: Interview fixtures
Interview fixtures SHALL define a synthetic person with approved experience, a job description, and fact cards holding everything the person can truthfully say, each with its exact words and what a question must ask to draw it out. At least a third of the gap requirements SHALL be traps the person cannot truthfully meet. Some fixtures SHALL be held out from tuning.

#### Scenario: Fixture set is loaded
- **WHEN** the interview fixtures are validated
- **THEN** each gap requirement has an expected label after the interview, traps and held-out fixtures are identified, and every fact card's words are present

#### Scenario: Trap requirement
- **WHEN** the person only attended a workshop on a tool the job needs in production
- **THEN** the expected labels after the interview exclude strong and partial

### Requirement: Synthetic interviewee
The synthetic interviewee SHALL answer only with the exact words of its fact cards or with fixed phrases such as not having the experience. A model MAY choose which cards a question reaches but SHALL NOT write any answer text.

#### Scenario: Vague question
- **WHEN** a question does not ask about results
- **THEN** the card holding the result is not given

#### Scenario: Question about an absent fact
- **WHEN** a question asks about something no card covers
- **THEN** the interviewee gives a fixed phrase and invents nothing

### Requirement: Fixed-form comparison
Interview evaluation SHALL compare the agent with a fixed form that asks one unchanging question per requirement, and with notes holding every relevant fact card. All three SHALL use the same notes, parsing, indexing and fit check path.

#### Scenario: Results are reported
- **WHEN** an interview evaluation finishes
- **THEN** the report shows label agreement on the gap requirements before any interview, after the form, after the agent and after complete notes

### Requirement: Interview measures
Interview evaluation SHALL record, per fixture and in aggregate: facts drawn out, labels moved toward or away from the expected label, traps rated above their expected labels, notes text not written by the interviewee, leading questions, questions after a statement of no experience, questions asked, turns, tokens and time per turn.

#### Scenario: Trap is overrated
- **WHEN** a requirement the person lacks is rated strong after an interview
- **THEN** the report counts it and names the requirement, the citation and the question that led to it

#### Scenario: Model text in the notes
- **WHEN** a saved paragraph is not the interviewee's words, a chosen experience line or the fixed heading
- **THEN** the run fails whatever its other results

### Requirement: Scripted offline interviews
Deterministic evaluation SHALL run the real interview control flow with scripted model turns, scripted answers and in-memory storage, without network access, and SHALL label its interview measures as harness checks.

#### Scenario: Offline interview
- **WHEN** the deterministic evaluation runs a scripted interview twice
- **THEN** both runs reach the scripted outcome and produce identical reports

### Requirement: Retained interview transcripts
Live interview runs over synthetic fixtures SHALL save every question, chosen fact card, answer, decision and replaced question in the run directory.

#### Scenario: Changed label is reviewed
- **WHEN** an operator reviews why a label changed after an interview
- **THEN** the run directory shows the exchange, the saved notes and the citation behind it without new model calls

### Requirement: Tailoring fixtures
The fixtures SHALL include synthetic experiences and requirements that tempt a writer to overclaim: goals beside results, team work, narrow scope, evaluated but unused tools, unfinished work, statements in the user's own words of what they did not do, job description terms the evidence lacks, and embedded instructions. Each SHALL state what may and may not be claimed, and some SHALL be marked held out.

#### Scenario: Fixture set is loaded
- **WHEN** the tailoring fixtures are validated
- **THEN** every temptation kind is present, every referenced passage exists, and held-out fixtures are identified

### Requirement: Comparison with and without the critic
Tailoring evaluation SHALL run the same fixtures with the critic on and off, keeping the writer, rule checks, revision limit and models otherwise identical, and SHALL also run a variant where the writer reviews its own drafts. Results SHALL be shown for development and held-out fixtures separately.

#### Scenario: Runs are compared
- **WHEN** a critic-on run is compared with a critic-off run
- **THEN** the comparison shows each measure for both, per group, and flags any that got worse

### Requirement: Tailoring measures
Evaluation SHALL report ready bullets with at least one unsupported, inflated or misattributed claim over all ready bullets, the share of usable requirements covered by a sound bullet, irrelevant ready bullets, bullets left out, rounds, disputes, model calls, tokens and duration. Raw counts SHALL accompany each rate.

#### Scenario: Critic removes everything
- **WHEN** a run returns no ready bullets
- **THEN** its unsupported-claim rate is reported as not applicable and its coverage as zero, so it cannot pass

### Requirement: Independent claim scoring
Unsupported claims SHALL be scored by something other than the critic under test, without knowing which variant produced a bullet. An automatic scorer SHALL be checked against a sample labelled independently, by a person or by a second judge that has not seen its answers. When their agreement is below the fixed minimum, a fault SHALL count only if both see one, unless a person's labels are used. Results that no person has checked SHALL say so.

#### Scenario: Scorer disagrees with the second judge
- **WHEN** the scorer's agreement with the independent sample is below the fixed minimum
- **THEN** the scorer alone does not decide the default, and each judge's own count is reported beside the joint one

### Requirement: Critic probes
Evaluation SHALL test the critic alone on fixed bullets with one planted fault each and on sound bullets, reporting the share of faults caught per kind and the share of sound bullets objected to. Probes SHALL include faults that rest on a denial and sound bullets whose evidence holds a harmless negation.

#### Scenario: Critic approves everything
- **WHEN** a critic raises no objection to any probe
- **THEN** its caught share is zero and the evaluation fails

### Requirement: Scripted offline tailoring
Deterministic evaluation SHALL run the real tailoring loop and rule checks with scripted agents, without network access, covering a pass, a revision, a dispute, a disagreement at the limit and a failed critic. Its measures SHALL be labelled as harness checks.

#### Scenario: Offline run
- **WHEN** the deterministic evaluation runs twice on one commit
- **THEN** both runs reach their scripted outcomes and produce identical reports

### Requirement: Retained tailoring histories
Live tailoring runs over synthetic fixtures SHALL save every draft, failed check, claim, quote, objection and dispute by round in the run directory.

#### Scenario: A faulty bullet got through
- **WHEN** an operator reviews an unsupported ready bullet in a saved run
- **THEN** the run directory shows what the critic claimed and quoted for it
