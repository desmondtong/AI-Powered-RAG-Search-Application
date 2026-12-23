# pipeline-explainer Specification

## Purpose
Defines the "How it works" page: a static, interactive explainer that follows one synthetic example through the whole RAG pipeline (ingest, index, retrieve and judge) so that a reader can understand how JD Fit Check turns an uploaded file into a cited fit claim.

## Requirements

### Requirement: How it works page
The application SHALL provide a page at `/how-it-works` with the heading "How it works" and a one-sentence introduction, reached from the Help page rather than from a top-bar destination. The browser tab title SHALL contain "How it works" and "JD Fit Check". The page SHALL use the shared page frame, so its heading starts at the same horizontal position as the other pages' headings. The page SHALL be organised as three acts, in this order, each with a heading and a stable anchor:
- "Ingest" (`#ingest`)
- "Index" (`#index`)
- "Retrieve and judge" (`#retrieve`)

#### Scenario: Page is opened
- **WHEN** the user activates the "How the matching works" link on the Help page
- **THEN** `/how-it-works` opens with the heading "How it works", and the three acts appear in order

#### Scenario: An act is linked directly
- **WHEN** the user opens `/how-it-works#retrieve`
- **THEN** the page scrolls to the "Retrieve and judge" act, and its heading is visible below the sticky top bar

#### Scenario: Heading lines up with other pages
- **WHEN** the user moves between Help and `/how-it-works` at 1440 px
- **THEN** both page headings start at the same horizontal position

### Requirement: Static page with bundled synthetic data
The page SHALL make no API request and SHALL read no user data. Every figure SHALL use synthetic data bundled with the application. The page SHALL render fully when the experience API, Supabase and Gemini are unavailable.

#### Scenario: Services unavailable
- **WHEN** the experience API is unreachable and the user opens `/how-it-works`
- **THEN** the whole page and every figure render, and only the top-bar pill reflects the unavailable count

#### Scenario: No network requests from the page
- **WHEN** the page is loaded and every figure is stepped through to its end
- **THEN** no request is made to `/api/*`, Supabase or Gemini

### Requirement: Overview map and progress
The page SHALL open with an overview map of the pipeline showing these stages in order: Extract, Parse, Review, Index, Search, Judge and Cite. Each stage SHALL link to the place on the page that explains it.

On screens 1024 px or wider, a mini-map SHALL stay visible while the acts scroll and SHALL mark the act currently in view. On narrower screens, the mini-map SHALL NOT be shown, and nothing SHALL scroll horizontally.

#### Scenario: Jump from the overview map
- **WHEN** the user activates "Search" in the overview map
- **THEN** the page moves to the hybrid search explanation, and the URL hash changes to its anchor

#### Scenario: Mini-map follows reading position
- **WHEN** the page is viewed at 1280 px and the user scrolls from the "Index" act into the "Retrieve and judge" act
- **THEN** the mini-map stays visible and its marked act changes from "Index" to "Retrieve and judge"

#### Scenario: Phone width
- **WHEN** the page is viewed at 375 px
- **THEN** the overview map, the acts and every figure fit the width without horizontal scrolling of the page

### Requirement: One running example
The page SHALL follow one synthetic running example through every act:
- an experience file whose source text contains the sentence "Designed and built TypeScript REST APIs on Node.js for carrier dispatch, serving 40 partner integrations.";
- a job description that asks for TypeScript REST APIs on Node.js.

Every figure that shows a passage, chunk, vector, handle or citation SHALL show this example, alone or among other synthetic passages, and SHALL mark it the same way in every figure.

#### Scenario: Example is traceable
- **WHEN** the reader steps through the extraction, chunking, embedding, search and validation figures
- **THEN** the running example sentence is present and visually marked in each one, and it ends as the quote of a cited claim

### Requirement: Consistent visual vocabulary
Each kind of data object SHALL keep one colour and shape treatment across every figure:
- source block
- evidence item
- parent
- child chunk
- embedding vector
- requirement
- passage handle
- citation

The page SHALL include a legend that names each treatment. Colour SHALL NOT be the only way an object kind is distinguished: each kind SHALL also have a label, shape or icon.

#### Scenario: Legend matches figures
- **WHEN** the reader compares the legend with a figure that shows child chunks and passage handles
- **THEN** both use the same treatments the legend names, and each object is also identified by a label or shape

### Requirement: Ingest figures
The Ingest act SHALL include two interactive figures that use the running example's data:
- **Extraction:** a file becomes ordered source blocks with stable IDs, kept word for word.
- **Quote resolution:** a model quote is resolved to an exact span of a block, by an exact match, a normalised match or the whole block. The model's own text is never used as the span.

#### Scenario: Quote resolution outcomes
- **WHEN** the reader steps through the quote resolution figure
- **THEN** the figure shows an exact match, a match found after normalising quotes and spaces, and a fallback to the whole block, and each resolved span is text taken from the block

### Requirement: Index figures
The Index act SHALL include four interactive figures that use the running example's data:
- **Chunking:** one parent and its child chunks, each cut at the latest natural break before the target, with a child target-size control.
- **Embedding text and citation text:** headers plus exact child text; the headers can be hidden.
- **Embedding space:** real embeddings on a 2-D map, with nearest passages for a chosen query.
- **What search can see:** the eligibility chain.

#### Scenario: Chunk size control
- **WHEN** the reader lowers the child target size in the chunking figure
- **THEN** the example parent is split into more child chunks, and every cut falls after a natural break (a blank line, line break, sentence end, semicolon, comma or space) or at the maximum

#### Scenario: Eligibility toggle
- **WHEN** the reader marks the running example's file as deleted in the "What search can see" figure
- **THEN** its chunks are shown as unreachable, and the figure states that they can no longer be retrieved or cited

#### Scenario: Draft and superseded
- **WHEN** the reader marks the example's revision as a draft, or as superseded by a newer indexed revision
- **THEN** the draft's or superseded revision's chunks are shown outside the searchable set

### Requirement: Retrieve and judge figures
The Retrieve and judge act SHALL include five interactive figures that use the running example's data:
- **Typed requirements:** an injected instruction has no effect.
- **Hybrid search:** RRF fusion with a `k` control and a keyword on/off switch.
- **Context packing:** round-robin packing with a budget control.
- **Computed facts:** periods on a timeline, with overlaps counted once.
- **Validation:** unsupported claims are corrected or downgraded deterministically.

#### Scenario: Hybrid search control
- **WHEN** the reader turns the keyword side off in the hybrid search figure
- **THEN** the fused ranking equals the vector ranking, and a passage found only by its exact tool name drops out of the top results

#### Scenario: Changing k
- **WHEN** the reader changes `k` in the hybrid search figure
- **THEN** every fused score shown is recomputed as the sum over sides of `1 / (k + rank)`, and the fused order updates

#### Scenario: Context budget control
- **WHEN** the reader lowers the budget in the context packing figure until a second experience no longer fits
- **THEN** every requirement still keeps its best experience, and the experience that does not fit whole is shown as partial

#### Scenario: Injected instruction
- **WHEN** the reader steps through the typed requirements figure
- **THEN** the job description's injected instruction is shown as data that produces no requirement and no change to any label

#### Scenario: Years below the minimum
- **WHEN** the reader steps through the computed facts and validation figures for a years requirement whose merged total is below its minimum
- **THEN** overlapping months are counted once, and a positive label for that requirement is capped at partial

### Requirement: Explanations of the app's screens
The Review and Approve stages and "Open in source" SHALL be explained in prose, each with a simple schematic animation. The animations SHALL use abstract shapes and SHALL NOT reproduce the application's screens, controls or copy:
- **Review:** blocks become cited, structural, excluded or unassigned; approval unlocks when none is unassigned.
- **Approve:** the approved content is frozen.
- **Open in source:** a handle leads back to its file and the cited sentence is highlighted.

#### Scenario: Review schematic
- **WHEN** the reader plays the Review schematic
- **THEN** it shows each unassigned block being added or excluded, and the approval marker unlocking only after the last unassigned block is handled

### Requirement: Reader-controlled pacing
No figure or schematic SHALL animate on its own when the page loads. Each multi-step figure SHALL offer Back, Next and Replay controls and SHALL show its position as "Step N of M". The text for the current step SHALL be shown next to or below the figure.

#### Scenario: Stepping a figure
- **WHEN** the reader activates Next on a figure at "Step 1 of 4"
- **THEN** the figure moves to step 2, its caption updates, and Back becomes available

#### Scenario: Replay
- **WHEN** the reader activates Replay on a figure at its last step
- **THEN** the figure returns to step 1

### Requirement: Accessible figures
Every figure control SHALL be operable by keyboard and SHALL have an accessible name. Each figure SHALL have a text equivalent that states what its current step shows, and step changes SHALL be announced politely.

#### Scenario: Keyboard only
- **WHEN** the reader moves through the page with Tab and activates figure controls with Enter, Space or arrow keys
- **THEN** every step and parameter of every figure can be reached and changed

#### Scenario: Screen reader
- **WHEN** a screen reader user activates Next on a figure
- **THEN** the new step's caption is announced, and the figure's text equivalent describes the new state

### Requirement: Reduced motion and themes
When the reader prefers reduced motion, figures SHALL change state without animated movement, and no information SHALL be conveyed only through motion. The page SHALL use the Porcelain & Cobalt tokens and SHALL be legible in both light and dark appearance.

#### Scenario: Reduced motion
- **WHEN** the operating system requests reduced motion and the reader steps a figure
- **THEN** the figure shows the next state immediately without animated movement, and the caption still describes the change

#### Scenario: Dark appearance
- **WHEN** Settings is set to Dark and the reader opens the page
- **THEN** every figure, legend and callout uses dark tokens and remains legible

### Requirement: Learning aids
Each act SHALL:
- end with an "In the code" list naming the modules that implement it;
- include at least one misconception callout that states a common wrong assumption and the correct behaviour;
- put details beyond the main explanation in "Go deeper" panels, collapsed by default.

#### Scenario: Misconception callout
- **WHEN** the reader reaches the embedding text figure
- **THEN** a callout states that the text used for embedding is not the text that is cited, and explains why

### Requirement: Real embedding snapshot
The embedding space figure SHALL use a committed snapshot of real embeddings of synthetic passages, made with the production embedding model, dimensions and document task type, and projected to two dimensions. Highlighted neighbours SHALL be ranked by cosine similarity in the full embedding space, not by 2-D distance. The figure SHALL state that the 2-D layout is approximate.

#### Scenario: Neighbours use full-dimensional similarity
- **WHEN** the reader chooses the running example's query in the embedding space figure
- **THEN** the highlighted neighbours are the passages with the highest cosine similarity in the full embedding space, the running example sentence is among them, and the figure notes that the 2-D positions are approximate

### Requirement: Snapshot provenance and regeneration
The snapshot SHALL record the embedding model, the dimensions, the projection method and the generation date, and the embedding figure SHALL show them. Regenerating the snapshot SHALL be a deliberate developer action that uses only synthetic text. It SHALL never happen when the page loads.

#### Scenario: Snapshot provenance
- **WHEN** the reader opens the embedding figure's "Go deeper" panel
- **THEN** it shows the embedding model, dimensions, projection method and generation date recorded in the snapshot

#### Scenario: Page load does not embed
- **WHEN** the page loads without a Gemini key configured
- **THEN** the embedding figure renders from the committed snapshot

### Requirement: Figures match the pipeline
Numbers the page states or uses in figures SHALL equal the pipeline's configured defaults: search depth, RRF constant, hits and experiences per requirement, requirements per batch, context budget, requirement limit, chunk size targets and embedding dimensions. Example embedding texts SHALL follow indexing's header rules. A test SHALL fail when any of these diverges. Page text SHALL describe only behaviour the application has.

#### Scenario: Pipeline default changes
- **WHEN** a developer changes the default requirements per batch from 10 to 8 without updating the page
- **THEN** the explainer test suite fails and names the stale value

#### Scenario: Header rules change
- **WHEN** indexing's embedding header rules change
- **THEN** the example embedding text shown on the page changes to match, or the explainer test suite fails

### Requirement: Investigation explanation
While investigation is enabled by default, the "Retrieve and judge" act SHALL explain in prose which requirements are investigated, what the agent can look up, that it can lower as well as raise a label, and that the same citation validation applies. Limits it states SHALL equal the configured defaults, checked by a test.

#### Scenario: Reader reaches the judging section
- **WHEN** the reader finishes the validation figure
- **THEN** a section explains the investigation of doubtful requirements and its limits

#### Scenario: Limit changes
- **WHEN** a developer changes the default number of model turns without updating the page
- **THEN** the explainer test suite fails

#### Scenario: Investigation is off by default
- **WHEN** the shipped default leaves investigation disabled
- **THEN** the page does not describe investigation as part of the pipeline
