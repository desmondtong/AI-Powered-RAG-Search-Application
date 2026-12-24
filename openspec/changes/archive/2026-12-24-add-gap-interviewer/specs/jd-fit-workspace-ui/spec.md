# Spec Delta

## ADDED Requirements

### Requirement: Start an interview from a report
While interviews are available, a report with partial, weak or missing requirements SHALL offer an interview about them. The choice SHALL list those requirements with weak and missing ones selected, up to the limit and must-haves first, and partial ones unselected.

#### Scenario: Report has gaps
- **WHEN** a report has two missing, one weak and three partial requirements
- **THEN** the interview choice lists all six with the missing and weak ones selected, and says how many can be chosen

#### Scenario: Report has no gaps
- **WHEN** every requirement is strong
- **THEN** no interview is offered

#### Scenario: Older saved report
- **WHEN** the user opens a recent check stored before this change
- **THEN** an interview can be started from it

### Requirement: Interview page
An interview SHALL have its own address and show the requirement being asked about, progress through the selected requirements, the exchange so far, the current question, an answer field, and the controls "I don't have this", "Skip" and "Finish". It SHALL state that only the user's own words are saved.

#### Scenario: Question is shown
- **WHEN** an interview is waiting for an answer
- **THEN** the page shows the requirement, "Requirement 2 of 5", the question, the answer field and the three controls

#### Scenario: Waiting for the next question
- **WHEN** an answer has been sent
- **THEN** the answer appears in the exchange, the controls show a pending state, and the next question is announced once to assistive technology when it arrives

#### Scenario: Sending fails
- **WHEN** the connection drops while an answer is being sent
- **THEN** the typed text stays in the field with a retry, and retrying does not record it twice

#### Scenario: Unsent text
- **WHEN** the user leaves the page with text typed but not sent
- **THEN** the page warns before the text is lost

#### Scenario: Keyboard and phone
- **WHEN** the page is used by keyboard alone or at 390 px width
- **THEN** every control can be reached and used, and nothing scrolls sideways

### Requirement: Notes check page
After the last question the interview page SHALL show the proposed notes as editable text grouped by job or project, with a control to leave each one out, a list of requirements closed as no experience or skipped, and one primary action that saves the notes. Saving SHALL then start extraction and parsing as an upload does and lead to the review of the draft.

#### Scenario: Notes are saved
- **WHEN** the user saves the notes and both stages succeed
- **THEN** the page leads to the notes file with "Start review" as its primary action

#### Scenario: Job is not known
- **WHEN** an answer has not been linked to a job or project
- **THEN** the user can choose one of their approved experiences, type a name, or leave it unnamed

#### Scenario: Processing fails after saving
- **WHEN** the notes are saved and parsing fails
- **THEN** the notes file page shows the failure with its retry, and the notes are not lost

### Requirement: Find and remove interviews
Fit Check SHALL list the workspace's unfinished interviews with their job title, progress and last activity, each with a way to continue and to delete it after an in-place confirmation. A finished interview SHALL offer to evaluate the same job description again.

#### Scenario: Unfinished interview
- **WHEN** the user opens Fit Check with one unfinished interview
- **THEN** it is listed with "Continue", which opens it at the waiting question

#### Scenario: Interview is deleted
- **WHEN** the user confirms deleting an interview
- **THEN** it disappears from the list and its address reports that it was not found

#### Scenario: Evaluate again
- **WHEN** the notes are indexed and this browser still holds the original check
- **THEN** the user can open Fit Check with that job description filled in, and evaluation starts only when they ask for it

#### Scenario: Original check is gone
- **WHEN** this browser no longer holds the original check
- **THEN** the link opens Fit Check and says the job description must be pasted again
