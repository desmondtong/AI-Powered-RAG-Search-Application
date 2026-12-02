# Proposal

## Why

The RAG pipeline is now complex, and the only place it is explained is long prose in the README and the module READMEs. The recent changes added extraction schema v2, block dispositions, hybrid search, experience-level context, computed facts and batched judging. The owner wants to understand the whole pipeline at a glance and to have a polished explainer that can later serve as a portfolio piece. Tutorial sites such as Distill, Bartosz Ciechanowski's essays and Jay Alammar's illustrated guides show that small interactive figures teach these ideas far better than text. Whether the page is made public is a separate, later decision; this change makes the page exist in the app.

## What Changes

- **New "How it works" page** at `/how-it-works`, reached from a new top-bar destination between "Experience" and "Help".
- **Three acts** follow one running example sentence from an uploaded file to a cited Fit Check claim:
  - **Ingest:** extract, parse, review, approve.
  - **Index:** chunk, embed, publish.
  - **Retrieve and judge:** requirements, hybrid search, context, facts, judge, validate, cite.
- **Overview map and mini-map.**
  - An overview map at the top links to each stage.
  - On wide screens, a mini-map stays visible and marks the current act.
- **Interactive figures for the RAG mechanics.** Each figure advances one step at a time under the reader's control (Back, Next, Replay), and some have a single parameter control.
  - **Ingest:**
    - extracting a file into numbered source blocks;
    - resolving a model quote to an exact span.
  - **Index:**
    - parent/child chunking with a target-size control;
    - embedding text compared with citation text;
    - a 2-D map of real embeddings with nearest neighbours for a query;
    - the eligibility chain that decides what search can see.
  - **Retrieve and judge:**
    - a job description split into typed requirements;
    - hybrid search fused with Reciprocal Rank Fusion, with a `k` control;
    - grouping by experience and packing into the context budget, with a budget control;
    - computed years facts on a timeline;
    - validation and downgrade of unsupported claims.
- **Schematic animations for the app's screens.** The Review gate and "Open in source" are explained in prose with simple abstract animations (blocks, chips, a highlight sweep), not replicas of the real UI, so they stay correct when the UI changes.
- **Tutorial practices.**
  - The same data object keeps the same colour and shape everywhere.
  - Misconception callouts.
  - Collapsible "Go deeper" panels.
  - "In the code" links to the owning module.
- **Static.** The page makes no API request and reads no user data. Every figure uses bundled synthetic data.
- **Real embedding snapshot.** The embedding figure uses a committed snapshot, generated once by a script that embeds synthetic passages with the production embedding configuration and projects them to 2-D.
- **Accessibility.** Every figure works by keyboard and has a text equivalent. Under reduced motion, figures change state without animating. Both themes use the existing Porcelain & Cobalt tokens.
- **Numbers taken from the pipeline.** Figures read their numbers (search depth, RRF constant, batch size, context budget, chunk sizes) from the pipeline's configuration defaults, and a test fails if the page's figures drift from them.
- **Top bar.** It gains a fourth destination. The phone-width rule changes so that all four destinations still fit at 375 px.

## Capabilities

### New Capabilities
- `pipeline-explainer`: the static "How it works" page. Covers its structure, the running example, the interactive figures and their controls, the schematic UI animations, accessibility and reduced motion, the bundled embedding snapshot, and keeping its numbers in step with the pipeline.

### Modified Capabilities
- `jd-fit-workspace-ui`: "Top-bar navigation" goes from three destinations to four, adding "How it works" (`/how-it-works`) between "Experience" and "Help". "Top bar at phone width" must fit four destinations at 375 px.

## Impact

- **New code:**
  - `app/how-it-works/` (page and figure components);
  - `app/lib/pipelineExplainer/` (copy, running example, snapshot JSON, a pure figure model, tests);
  - a snapshot-generation script under `scripts/`.
- **Changed code:**
  - `app/components/TopBar.tsx` and `NAV` in `app/lib/experience/workspace/copy.ts`;
  - the browser test runner (`scripts/test-browser.mjs`) and the screenshot capture script;
  - CI, which gains the new unit suite;
  - the README "Pages" section.
- **Dependencies:** none planned. Figures use SVG, React state, CSS and React's built-in `<ViewTransition>`. A library is added only if a specific figure proves it needs one, and that is recorded in design.md.
- **Data and APIs:** no migration, no API change, no new environment variable at runtime. The snapshot script needs `GEMINI_API_KEY` only when the owner regenerates the snapshot. It uses only synthetic text and writes only the committed JSON file.
- **Evaluations:** none apply. The change reads pipeline configuration and runs the existing header builder and planners on synthetic text, but it changes no prompt, model, model setting, response schema, chunking, embedding, search or scorer. Parse coverage and live JD-fit results cannot move.
- **Tests:** a new unit suite for the figure model and the configuration-drift check, and a browser test for the page. Because the top bar changes, `npm run test:browser` must pass and a real browser walkthrough is required.
