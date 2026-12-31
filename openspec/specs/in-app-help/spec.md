# in-app-help Specification

## Purpose
Defines the Help page as the single home for how-to content about JD Fit Check, organised by feature, so that instructions for current and future features live in one place instead of being scattered across working screens.

## Requirements

### Requirement: Help page
The application SHALL provide a Help page at `/help`, reachable from the "Help" top-bar destination. It SHALL have the heading "Help" and these sections, in this order, each with a heading and a stable anchor: "Fit Check" (`#fit-check`), "Experience" (`#experience`), "Reviewing a draft" (`#review`), "When something goes wrong" (`#troubleshooting`), "Settings" (`#settings`) and "How the matching works" (`#matching`). The last section SHALL link to the `/how-it-works` explainer.

#### Scenario: Help is opened
- **WHEN** the user activates the "Help" top-bar destination
- **THEN** `/help` opens with the heading "Help", the browser tab title contains "Help" and "JD Fit Check", and the six sections appear in order

#### Scenario: A section is linked directly
- **WHEN** the user opens `/help#experience`
- **THEN** the page scrolls to the Experience section, and its heading is visible below the sticky top bar rather than hidden under it

#### Scenario: Explainer is wanted
- **WHEN** the user reads the "How the matching works" section and activates its link
- **THEN** `/how-it-works` opens, and the "Help" top-bar destination stays marked current

### Requirement: Help table of contents
The Help page SHALL show an "On this page" list that links to every section in the page's order. On wide screens it SHALL stay visible while the sections scroll. On phone widths it SHALL appear once above the first section.

#### Scenario: Wide screen
- **WHEN** the Help page is viewed at 1024 px or wider and the user scrolls through the sections
- **THEN** the "On this page" list stays visible beside the content

#### Scenario: Phone width
- **WHEN** the Help page is viewed at 375 px
- **THEN** the "On this page" list appears above the first section, and nothing scrolls horizontally

#### Scenario: Jump to a section
- **WHEN** the user activates an entry in the "On this page" list
- **THEN** the page moves to that section and the URL hash changes to its anchor

### Requirement: Help section content
- **Fit Check section:** SHALL explain how to paste a job description, evaluate it, read the four fit groups and what each means, filter the report, open a citation in its source file, start a new check, reopen a recent check and copy or print a report. It SHALL say that only indexed files are searched and that a very short job description asks before it runs.
- **Experience section:** SHALL list the six pipeline stages in order with one sentence each, and SHALL explain uploading a new version of a file.
- **Reviewing a draft section:** SHALL explain attaching a source passage with "Add passage" by selecting text in the document or choosing from a list, what unassigned, "Heading or layout" and excluded blocks mean, excluding all remaining unassigned paragraphs at once, the evidence types and "Whose work" values, ticking "Checked against source", the keyboard shortcuts, and what to do when the parse is wrong.
- **When something goes wrong section:** SHALL explain that PDFs need selectable text, what to do when extraction, parsing or indexing fails, what an empty or no-evidence report means, and how to bring an updated CV in without creating a duplicate.
- **Settings section:** SHALL explain the Auto, Light and Dark appearance options and where to find them, and the technical report details setting.
- **How the matching works section:** SHALL say in one or two sentences what the explainer covers and link to it.

Help text SHALL describe only behaviour the application has.

#### Scenario: Experience section
- **WHEN** the user reads the Experience section
- **THEN** it lists Upload, Extract, Parse, Review, Approve and Index in that order with exactly one sentence each, then explains "Upload new version"

#### Scenario: Reviewing a draft section
- **WHEN** the user opens `/help#review`, directly or from the approval gate's "How to review" link
- **THEN** the section covers "Add passage" with its two choices, resolving unassigned paragraphs with "Add to …", "Exclude" or "Exclude all remaining", what "Heading or layout" and excluded mean, the types and "Whose work" values by their on-screen labels, ticking "Checked against source" and why the gate asks before approving unchecked experiences, the arrow-key highlights and the Cmd/Ctrl+S and Cmd/Ctrl+Enter shortcuts, and removing an experience or re-parsing when the parse is wrong

#### Scenario: When something goes wrong section
- **WHEN** the user opens `/help#troubleshooting`
- **THEN** the section covers scanned PDFs without selectable text, retrying a failed stage, continuing interrupted indexing, an empty or no-evidence report, and using "Upload new version" for an updated CV

#### Scenario: Settings section
- **WHEN** the user reads the Settings section
- **THEN** it names the three appearance options, states that Auto follows the operating system and that the choice is saved in this browser, says the choice is in the account menu and on Settings, and explains the technical report details switch

#### Scenario: Fit Check section
- **WHEN** the user reads the Fit Check section
- **THEN** it covers entering a job description, that only indexed files are searched, the short-description check, the verdict and the four fit groups (Strong, Partial, Weak, Not in your files yet) with their meanings, must-haves and nice-to-haves, filtering by the requirement bar, opening a citation and returning to the report, "New check", the "Recent" menu, and copying or printing a report

### Requirement: Help is a plain reading page
The Help page SHALL make no API request and SHALL render fully without experience data. It SHALL use the same Porcelain & Cobalt tokens and themes as every other screen. Its paragraphs, steps and definitions SHALL be held to a readable measure of at most about 75 characters per line.

#### Scenario: Help with the API unavailable
- **WHEN** the experience API is unreachable and the user opens `/help`
- **THEN** the full Help content renders, and only the top-bar pill reflects the unavailable count

#### Scenario: Help in either theme
- **WHEN** the Help page is viewed in the light and in the dark theme
- **THEN** headings, body text, links and the "On this page" list are legible in both

#### Scenario: Wide screen measure
- **WHEN** the Help page is viewed at 1440 px
- **THEN** no paragraph or definition line in it runs longer than about 75 characters

### Requirement: Interview help
While interviews are available, the Fit Check section of Help SHALL explain how to start an interview from a report, the choices at each question, that only the user's own words are saved, that the notes must be reviewed, approved and indexed before a fit check uses them, and how to resume or delete an interview.

#### Scenario: Interviews are available
- **WHEN** the user reads the Fit Check section while interviews are on
- **THEN** it covers starting, "I don't have this", skipping, finishing, checking the notes, the review that follows, resuming and deleting

#### Scenario: Interviews are off
- **WHEN** interviews are off
- **THEN** Help does not mention them

### Requirement: Help explains resume bullets
While tailoring ships enabled, the Fit Check section SHALL explain how to draft bullets from a report, that each comes only from approved files and links to its source, what "Left out" means, how to copy, that bullets stay in this browser, and that the user should read them before use.

#### Scenario: Reader opens the Fit Check section
- **WHEN** the user reads the Fit Check section while tailoring ships enabled
- **THEN** it covers drafting, sources, "Left out", copying and where bullets are kept

#### Scenario: Tailoring ships disabled
- **WHEN** the shipped default leaves tailoring off
- **THEN** Help does not describe it
