# Spec Delta

## MODIFIED Requirements

### Requirement: Help section content
- **Fit Check section:** SHALL explain how to paste a job description, evaluate it, read the four fit groups, filter the report, open a citation in its source file and reopen a recent check.
- **Experience section:** SHALL list the six pipeline stages in order with one sentence each.
- **Reviewing a draft section:** SHALL explain attaching a source span, what unassigned, structural and excluded blocks mean, the evidence kinds and attributions, and what to do when the parse is wrong.
- **Settings section:** SHALL explain the Auto, Light and Dark appearance options and where to find them.

Help text SHALL describe only behaviour the application has.

#### Scenario: Experience section
- **WHEN** the user reads the Experience section
- **THEN** it lists Upload, Extract, Parse, Review, Approve and Index in that order with exactly one sentence each

#### Scenario: Reviewing a draft section
- **WHEN** the user opens `/help#review`, directly or from the approval gate's "How to review" link
- **THEN** the section covers selecting text to attach a span, resolving unassigned blocks with "Add to …" or "Exclude", what structural and excluded mean, the kinds and attributions by their on-screen labels, marking experiences checked, and removing an experience or re-parsing when the parse is wrong

#### Scenario: Settings section
- **WHEN** the user reads the Settings section
- **THEN** it names the three appearance options, states that Auto follows the operating system and that the choice is saved in this browser, and says Settings is opened from the account menu

#### Scenario: Fit Check section
- **WHEN** the user reads the Fit Check section
- **THEN** it covers entering a job description, the verdict and the four fit groups (Strong, Partial, Weak, Not in your files yet), filtering by the requirement bar, opening a citation and returning to the report, and reopening a recent check
