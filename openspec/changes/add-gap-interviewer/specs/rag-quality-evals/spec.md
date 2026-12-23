# Spec Delta

## MODIFIED Requirements

### Requirement: Read-only evaluation runner
The evaluation runner SHALL NOT create, approve, index, retry, publish, delete, upload, or otherwise mutate experience, evidence-index, database, or Storage state in any mode. Mutation SHALL occur only in the corpus commands and in the live interview evaluation, which writes only to evaluation workspaces it created.

#### Scenario: Runner executes
- **WHEN** deterministic or live evaluation runs
- **THEN** mutation spies on ingestion, JD-fit, evidence-index, database, and Storage seams observe no calls

#### Scenario: Interview evaluation writes
- **WHEN** the live interview evaluation saves, approves and indexes notes
- **THEN** every write names an evaluation workspace created by that run, and a run pointed at any other workspace is refused before its first write

## ADDED Requirements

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
