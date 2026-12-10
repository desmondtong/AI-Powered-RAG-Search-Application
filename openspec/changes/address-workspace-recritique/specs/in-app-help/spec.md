## MODIFIED Requirements

### Requirement: Help section content
- **Fit Check section:** SHALL explain how to paste a job description, evaluate it, read the four fit groups and what each means, filter the report, open a citation in its source file, start a new check, reopen a recent check and copy or print a report.
- **Experience section:** SHALL list the six pipeline stages in order with one sentence each, and SHALL explain uploading a new version of a file.
- **Reviewing a draft section:** SHALL explain attaching a source passage by selecting text or with "Choose passage", what unassigned, "Heading or layout" and excluded blocks mean, the evidence types and "Whose work" values, marking experiences checked, the keyboard shortcuts, and what to do when the parse is wrong.
- **When something goes wrong section:** SHALL explain that PDFs need selectable text, what to do when extraction, parsing or indexing fails, what an empty or no-evidence report means, and how to bring an updated CV in without creating a duplicate.
- **Settings section:** SHALL explain the Auto, Light and Dark appearance options and where to find them, and the technical report details setting.

Help text SHALL describe only behaviour the application has.

#### Scenario: Experience section
- **WHEN** the user reads the Experience section
- **THEN** it lists Upload, Extract, Parse, Review, Approve and Index in that order with exactly one sentence each, then explains "Upload new version"

#### Scenario: Reviewing a draft section
- **WHEN** the user opens `/help#review`, directly or from the approval gate's "How to review" link
- **THEN** the section covers selecting text or using "Choose passage" to attach a source passage, resolving unassigned paragraphs with "Add to …" or "Exclude", what "Heading or layout" and excluded mean, the types and "Whose work" values by their on-screen labels, marking experiences checked and why the gate asks before approving unchecked ones, the arrow-key highlights and the Cmd/Ctrl+S and Cmd/Ctrl+Enter shortcuts, and removing an experience or re-parsing when the parse is wrong

#### Scenario: When something goes wrong section
- **WHEN** the user opens `/help#troubleshooting`
- **THEN** the section covers scanned PDFs without selectable text, retrying a failed stage, continuing interrupted indexing, an empty or no-evidence report, and using "Upload new version" for an updated CV

#### Scenario: Settings section
- **WHEN** the user reads the Settings section
- **THEN** it names the three appearance options, states that Auto follows the operating system and that the choice is saved in this browser, says the choice is in the account menu and on Settings, and explains the technical report details switch

#### Scenario: Fit Check section
- **WHEN** the user reads the Fit Check section
- **THEN** it covers entering a job description, the verdict and the four fit groups (Strong, Partial, Weak, Not in your files yet) with their meanings, filtering by the requirement bar, opening a citation and returning to the report, "New check", the "Recent" menu, and copying or printing a report
