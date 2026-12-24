# Spec Delta

## MODIFIED Requirements

### Requirement: Separate experience upload workflow
The system SHALL accept DOCX and selectable-text PDF experience files through the experience upload workflow, which is the application's only intake for the user's own documents. Interview notes are the only other way a source is created. It SHALL NOT require user-authored JSON, perform OCR, or convert legacy binary DOC files in v1.

#### Scenario: Experience file is uploaded
- **WHEN** the user uploads a supported experience file
- **THEN** the system creates or resolves a source identity and begins an experience ingestion workflow

#### Scenario: Legacy DOC is uploaded
- **WHEN** the user uploads a legacy binary DOC file
- **THEN** the system reports the unsupported format without extracting, parsing, or publishing evidence

#### Scenario: Unsupported or unreadable file
- **WHEN** the file is unsupported, encrypted without usable text, image-only, empty, or still unusably garbled after available extraction attempts
- **THEN** the system reports that text extraction cannot proceed and does not invoke structured parsing or publish evidence

## ADDED Requirements

### Requirement: Interview notes source
The system SHALL accept notes the user confirmed in an interview as a source file of a supported type, created on the server. It SHALL have the same source identity, private retention, limits, duplicate handling and lifecycle as an uploaded file, and SHALL count towards the same workspace limits. Its name SHALL identify it as interview notes with the date and time of the interview.

#### Scenario: Notes are saved
- **WHEN** the user saves interview notes
- **THEN** a source named as interview notes exists in their workspace in the uploaded state, and can be downloaded, processed, reviewed and deleted like any other

#### Scenario: Same notes are saved again
- **WHEN** the same notes from the same interview are saved twice
- **THEN** the existing source is returned and no second one is created

#### Scenario: Source limit reached
- **WHEN** a demo workspace at its live-source limit saves notes
- **THEN** the save is refused naming the limit, no file is stored, and the notes can be saved after a file is deleted

### Requirement: Notes text is retained exactly
The text retained from interview notes SHALL equal the text the user confirmed, paragraph by paragraph. When it does not, the save SHALL fail without creating a source.

#### Scenario: Special characters
- **WHEN** a confirmed answer contains accented letters, quotation marks, angle brackets, an ampersand and a line break
- **THEN** the retained source blocks contain the same characters, with the line break separating two blocks

#### Scenario: Text cannot be retained
- **WHEN** extracting the prepared notes gives different text from what the user confirmed
- **THEN** no source is created and the user is told the notes could not be saved
