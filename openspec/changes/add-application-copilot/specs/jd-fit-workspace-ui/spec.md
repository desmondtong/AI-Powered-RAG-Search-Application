# Spec Delta

## ADDED Requirements

### Requirement: Starting a Copilot run
When the Copilot is on, Fit Check SHALL offer "Run Copilot" as a secondary action beside "Evaluate fit", with one line saying what it does and that the job description is saved with the run. It SHALL follow the same empty-state and short-text rules as "Evaluate fit", and SHALL open the run page.

#### Scenario: Run is started
- **WHEN** the user pastes a full job description and activates "Run Copilot"
- **THEN** the run page opens and shows the fit check in progress

#### Scenario: Copilot is off
- **WHEN** the Copilot is off
- **THEN** Fit Check shows no Copilot action and works as before

### Requirement: Copilot run page
Each run SHALL have its own address showing the job title line, the current step, any open question, the activity trail, and the results so far using the existing fit report. "Fit Check" SHALL be the current destination in the top bar. At most one primary action SHALL be shown.

#### Scenario: Question is open
- **WHEN** the run waits for the user
- **THEN** the question and its choices appear above the results, focus moves to the question, and it is announced once

#### Scenario: Step is running
- **WHEN** a step is running
- **THEN** the page shows its name and elapsed time, offers Cancel, and says that the page must stay open for the next steps

#### Scenario: Citation is followed
- **WHEN** the user opens a citation from a run's report and goes back
- **THEN** the run page is shown at the same requirement

#### Scenario: Phone
- **WHEN** the run page is shown at 390 px
- **THEN** nothing scrolls sideways, and every choice can be used by keyboard and touch

### Requirement: Returning to a run
Fit Check SHALL list the workspace's unfinished runs with their title line, state and last activity, and SHALL give access to finished ones. The list SHALL come from the server, so it is the same in every browser of that workspace.

#### Scenario: Run waits for the user
- **WHEN** the user opens Fit Check while a run waits for an answer
- **THEN** the run is listed as waiting for them, and opening it shows the question

#### Scenario: Browser data was cleared
- **WHEN** the owner opens Fit Check in another browser
- **THEN** the same runs are listed
