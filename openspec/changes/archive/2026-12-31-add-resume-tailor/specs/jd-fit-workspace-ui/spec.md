# Spec Delta

## ADDED Requirements

### Requirement: Resume bullets section on a report
While tailoring is available, a report with at least one Strong or Partial requirement SHALL offer "Draft resume bullets". Activating it SHALL send one request and show progress with Cancel. The report SHALL stay readable and unchanged throughout.

#### Scenario: Bullets are drafted
- **WHEN** the user activates "Draft resume bullets"
- **THEN** one request is sent, the wait is shown in the section, and the bullets replace it and are announced

#### Scenario: Cancelled
- **WHEN** the user activates Cancel during the wait
- **THEN** the request is aborted, the section returns to its previous state and no error is shown

#### Scenario: Request fails
- **WHEN** the request ends with a retryable error
- **THEN** the section shows the cause and "Try again", and the report is still shown

#### Scenario: No usable requirement
- **WHEN** a report has no Strong or Partial requirement
- **THEN** the section is not shown

#### Scenario: Report is out of date
- **WHEN** the report is shown as stale
- **THEN** bullets cannot be drafted from it until the job description is evaluated again

### Requirement: Bullets shown with their sources
Ready bullets SHALL be grouped by experience. Each SHALL show its text, the requirements it answers, and a disclosure with the quoted passages, each with "Open in source". The section SHALL ask the user to read the bullets before using them.

#### Scenario: Source is opened
- **WHEN** the user opens a bullet's sources and activates "Open in source"
- **THEN** the file page opens at the cited passage

#### Scenario: Requirements without a bullet
- **WHEN** a Strong requirement has no ready bullet
- **THEN** the section names it as not covered

### Requirement: Left-out bullets are marked and not copyable
Bullets that did not pass SHALL appear only in a collapsed "Left out" list, each with its draft text, the words objected to and the reason in plain language. They SHALL have no copy control and SHALL NOT be included when all bullets are copied or the report is printed.

#### Scenario: Left-out bullet is read
- **WHEN** the user opens "Left out"
- **THEN** each entry says why, such as "Your files say this was a pilot in one store"

#### Scenario: Nothing was left out
- **WHEN** every bullet passed
- **THEN** no "Left out" list is shown

### Requirement: Copy resume bullets
The section SHALL offer copying one bullet or all ready bullets as plain text, without citation handles or requirement names. Copying all SHALL group bullets under their experience title. A failure SHALL be shown beside the control.

#### Scenario: All are copied
- **WHEN** the user activates "Copy all"
- **THEN** the clipboard holds only the ready bullets, grouped by experience, and a notice confirms it

### Requirement: Bullets kept with the recent check
The latest result SHALL be kept with its report in this browser only, and SHALL be shown again when that check is opened, without a request. Drafting again SHALL replace it only after the new result arrives. Checks saved without bullets SHALL open as before.

#### Scenario: Page is reloaded
- **WHEN** the user reloads after drafting bullets
- **THEN** the report and its bullets are shown and no request is sent to evaluate or tailor

#### Scenario: Stored bullets cannot be read
- **WHEN** a stored check's bullets are invalid
- **THEN** the report still opens and the section offers to draft them

### Requirement: Accessible bullets section
The section SHALL be operable by keyboard, announce its result once, and wrap within a 390 px screen without sideways scrolling. It SHALL NOT use the fit colours for a bullet's status.

#### Scenario: Phone
- **WHEN** a result with long bullets and an open source is shown at 390 px
- **THEN** all text wraps inside the section and every control is reachable
