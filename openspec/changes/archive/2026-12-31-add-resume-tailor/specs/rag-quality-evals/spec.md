# Spec Delta

## ADDED Requirements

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
