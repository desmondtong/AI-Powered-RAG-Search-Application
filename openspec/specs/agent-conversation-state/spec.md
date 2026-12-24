# agent-conversation-state Specification

## Purpose
Lets an agent pause for a person and continue later: conversations are saved per workspace, resume on any server instance, accept each reply once, and are removed when they expire or the user deletes them.

## Requirements

### Requirement: Conversations survive reloads and restarts
A conversation waiting for the user SHALL be saved so that it can be shown and continued by any server instance, with no state held only in a server's memory or in the browser.

#### Scenario: Page is reloaded
- **WHEN** the user reloads the page while a question is waiting
- **THEN** the earlier exchange and the same question are shown, and no model is called

#### Scenario: Server restarts between answers
- **WHEN** the instance that asked a question has stopped and another receives the answer
- **THEN** the conversation continues from that question

#### Scenario: User returns days later
- **WHEN** the user opens an unexpired conversation days later, in another browser of the same workspace
- **THEN** it continues where it stopped

### Requirement: Work can pause without a question
An agent SHALL be able to stop between two steps with nothing to ask and be continued by a later request, under the same saving, workspace and once-only rules as a reply.

#### Scenario: Next step is requested
- **WHEN** a conversation stopped after a step without a question and a request asks it to continue
- **THEN** the next step runs from the saved state, and a repeat of that request does not run the step twice

### Requirement: Accepted replies are not lost
Once the system has accepted a reply, a crash or a failed step SHALL NOT lose it or make the user type it again.

#### Scenario: Instance stops after accepting an answer
- **WHEN** the server stops after accepting an answer and before asking the next question
- **THEN** reopening the conversation continues from that answer without asking for it again

### Requirement: Each reply counts once
A reply SHALL name the question it answers. The system SHALL apply it once, and SHALL refuse a reply to a question that is no longer waiting without changing the conversation.

#### Scenario: Answer is sent twice
- **WHEN** the same answer to the same question arrives twice
- **THEN** it is recorded once and both requests get the current state

#### Scenario: Second tab is behind
- **WHEN** a tab still showing question 3 sends an answer after question 4 was asked
- **THEN** the reply is refused as out of date and the current state is returned

#### Scenario: Two replies at once
- **WHEN** two different replies to one question arrive together
- **THEN** one is applied and the other is refused

### Requirement: Conversations are confined to their workspace
A conversation SHALL be readable and changeable only by requests acting in its workspace. A request that names a conversation in another workspace SHALL be answered as if it does not exist.

#### Scenario: Visitor guesses an id
- **WHEN** a demo visitor requests a conversation of the owner or of another visitor
- **THEN** the answer is the same as for an unknown id

#### Scenario: Unfiltered query under a visitor session
- **WHEN** a query on any conversation table runs with a visitor's session and no workspace condition
- **THEN** it returns only that visitor's rows

### Requirement: Saved state is validated data
Saved conversation state SHALL be stored as plain data and checked when it is loaded. Loading it SHALL NOT run code or create objects named in it. State that fails the check SHALL NOT be continued.

#### Scenario: State was altered
- **WHEN** a saved conversation contains values its agent could not have written
- **THEN** it is reported as unable to continue and no model is called

#### Scenario: Limits after tampering
- **WHEN** a demo visitor alters their own saved state to reset its counters
- **THEN** the number of turns the workspace may take is still enforced by the database

### Requirement: Conversations expire
A conversation SHALL expire a configured time after its last activity, and no later than its workspace. An expired conversation SHALL be treated as not found and removed by the scheduled cleanup.

#### Scenario: Owner conversation expires
- **WHEN** an owner conversation has had no activity for longer than the configured time
- **THEN** it can no longer be opened, and the next cleanup removes all of its stored state

#### Scenario: Demo workspace expires
- **WHEN** a demo workspace expires
- **THEN** its conversations are removed with it

### Requirement: Conversations can be deleted
The user SHALL be able to delete a conversation at any time, which removes its questions, answers and saved state. Files already saved from it SHALL be kept and SHALL be deletable in the usual way.

#### Scenario: Conversation is deleted
- **WHEN** the user deletes an interview whose notes were saved
- **THEN** none of its stored state remains, and the notes file is unchanged

### Requirement: Only current state is kept
The system SHALL keep only the state needed to show and continue a conversation, not a history of every earlier step.

#### Scenario: Long conversation
- **WHEN** a conversation has had twenty turns
- **THEN** its stored steps do not grow with the number of turns

### Requirement: State from an older version
When a conversation was saved by a version of the agent that can no longer continue it, the system SHALL say so, keep the user's replies readable, and SHALL NOT guess how to continue.

#### Scenario: Deploy during a conversation
- **WHEN** a new version with an incompatible conversation format is deployed while a question waits
- **THEN** the user can still read, save as notes or delete what they wrote
