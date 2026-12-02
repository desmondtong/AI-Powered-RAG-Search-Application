# Design

## Context

See proposal.md for why this change exists, and the `pipeline-explainer` spec for what the page must do.

**Current state that shapes the approach**

- **Pages and copy.**
  - Pages are App Router server components under `app/`. Interactive parts are client components.
  - Copy lives in typed modules, such as `app/lib/experience/workspace/help.ts` and `copy.ts`, rather than in JSX.
  - The Help page is the precedent for a static page that makes no API request.
- **Design system.** Porcelain & Cobalt tokens in `app/globals.css` use `light-dark()`, so the theme follows the Settings appearance with no extra work. There is no animation library, and no `prefers-reduced-motion` handling exists yet.
- **Stack.** React 19.3 ships `<ViewTransition>`. The bundled Next 16 guide (`node_modules/next/dist/docs/01-app/02-guides/view-transitions.md`) says it works in the App Router with no configuration. Browsers without support simply skip the animation.
- **Pipeline numbers.**
  - Fit Check numbers come from `app/lib/jdFit/config.ts`. These are environment-overridable constants with defaults.
  - Chunk sizes come from `app/lib/experience/parentPlanning.ts`.
  - The RRF constant `60` and the search depth live in the SQL migration `20261202090000_approved_experience_hybrid_search.sql`; the depth is also mirrored as `JD_FIT_SEARCH_DEPTH`.
  - `parentPlanning.ts` reads `process.env` and pulls in server-side modules, so it should not be imported into client bundles.
- **Synthetic text.** `app/lib/ragQualityEvals/fixtures/strongMatch.ts` contains the running example sentence. `fixtures/scaleLibrary.ts` holds about 200 synthetic evidence passages with near-duplicates, which is enough to make an embedding map interesting.
- **Tests.** Unit suites are compiled per module with their own `tsconfig.*-tests.json` and run with `node --test`. Browser tests run through `scripts/test-browser.mjs` with Playwright. CI runs each unit suite as a step.

## Goals / Non-Goals

**Goals:**
- A polished explainer whose figures are cheap to keep correct as the pipeline evolves.
- Zero new runtime dependencies, unless a figure demonstrably needs one.
- Figures that are pure functions of `(step, parameters, bundled data)`, so their logic is unit-testable without a browser.

**Non-Goals:**
- Public hosting, static export or IAP changes (separate discussion).
- Live traces of the user's own Fit Check runs, or any read of user data.
- Quizzes or "predict then reveal" questions (possible later change).
- Changing any pipeline behaviour, prompt, model or configuration.
- Replicating the real Review or report screens.

## Decisions

### D1. Route, files and module boundaries

- **`app/how-it-works/page.tsx`** is a server component. It renders the static prose and passes plain data and configuration values to client figure components, so the server-only modules never reach the browser.
- **`app/how-it-works/_components/`** holds:
  - `Figure` (the shared frame with step controls, caption, live region and legend chip slots);
  - one component per figure;
  - `MiniMap`;
  - `OverviewMap`;
  - `Callout`;
  - `GoDeeper` (a native `<details>`).
- **`app/lib/pipelineExplainer/`** holds:
  - `content.ts`: all copy, the act and stage list, captions per step, callouts and "In the code" lists;
  - `example.ts`: the running example, a hand-authored approved revision built from the strong-match fixture text, plus the job description and its requirements;
  - `numbers.ts`: the figure constants; see D6;
  - `model/*.ts`: pure figure logic (quote resolution steps, chunk splitting, RRF fusion, round-robin packing, period merging, validation outcomes, eligibility);
  - `snapshot.json`: generated; see D5;
  - tests.
- **Alternative considered: a section in Help.** Rejected. The in-app-help spec restricts Help to how-to content, and this page explains internals.

### D2. Figures are hand-built SVG driven by React state; `<ViewTransition>` for step morphs

Each figure renders SVG (or HTML for text-heavy figures) from `model(step, params, data)`. Movement between steps uses:
- CSS transitions on transform and opacity for in-figure motion;
- React `<ViewTransition>` (from `react`) with a named element wherever an object should visibly travel between layouts (for example, a block becoming a chunk).

**Alternatives considered:**

| Option | Verdict |
| --- | --- |
| `motion` (Framer Motion) | Best layout-animation ergonomics, about 35 kB, needs its own reduced-motion wiring. Kept in reserve: add it only if a figure cannot be done with CSS plus `<ViewTransition>`, and record that in this design. |
| D3 | Only scales would be used; a linear map for one scatter does not justify it. |
| Lottie / Rive | Designer-authored assets that can't use theme tokens or real data. |
| Mermaid | Static. |
| Scrollytelling (sticky graphic driven by scroll position) | Weak on phones and hard to make accessible. Pacing via explicit controls instead (spec: Reader-controlled pacing). |

### D3. Visual vocabulary as tokens

`app/lib/pipelineExplainer/vocabulary.ts` maps each object kind to:
- a token-based colour pair (wash and border from the existing palette: cobalt, evidence, sand, amber, green, ink);
- a shape (rounded rectangle, pill, circle, document tab);
- a short label.

The legend and every figure read from this map, so a treatment cannot differ between figures. The running example is marked with a cobalt outline and a small "example" tag in every figure. Colour is never the only cue.

### D4. Pacing, accessibility and reduced motion

- **`Figure` frame.** It owns Back, Next and Replay buttons and a "Step N of M" label. It renders the caption from `content.ts` and an `aria-live="polite"` region that announces the caption on each change.
- **Parameter controls.** These use native `<input type="range">` and `<input type="checkbox">` with visible labels, so keyboard and screen-reader support come for free.
- **Text equivalent.** Each SVG gets `role="img"` and an `aria-label` derived from the step model.
- **Reduced motion.**
  - A global `@media (prefers-reduced-motion: reduce)` rule in `globals.css` sets explainer transition durations to 0.
  - View-transition pseudo-elements get `animation: none` under the same query.
  - States still change, so no meaning is lost.
- **Mini-map.** An `IntersectionObserver` marks the act in view. Below 1024 px it is not rendered at all (CSS `hidden lg:block`).

### D5. Embedding snapshot: generated once, committed, provenance recorded

`scripts/generate-explainer-snapshot.mjs` is run by hand with `node --env-file-if-exists=.env.local`. It compiles its TypeScript inputs the same way the eval CLI does (a dedicated `tsconfig`, or reusing the rag-eval build). It:

1. **Builds the corpus.** The running example's approved revision (from `example.ts`), planned with the real `buildExperienceParentPlan` and `buildExperienceChildPlan`, so its `embedding_text` uses the real header rules. Plus the scale library passages and the strong-match fixture's other passages, embedded as passage text. The total is about 200 points.
2. **Embeds the corpus.** It uses the production configuration: `GEMINI_EMBEDDING_MODEL` (default `gemini-embedding-001`), 1536 dimensions, `RETRIEVAL_DOCUMENT`. It also embeds three example queries with `RETRIEVAL_QUERY`:
   - the running example's retrieval query;
   - a paraphrase query;
   - an exact-term query.
3. **Ranks in full dimensions.** It computes cosine similarity in 1536 dimensions and keeps the top 8 neighbours per query.
4. **Projects to 2-D with PCA.** The PCA is implemented in the script (power iteration, deterministic seed). Queries are projected with the same components.
5. **Ranks the keyword side.** Keyword ranks for the hybrid-search figure are computed with the same rule as the SQL function: each key term matched as a phrase over lower-cased `simple` tokens of the embedding text, ordered by number of matched terms, then by vector rank. This is a faithful simplification of `ts_rank`, and the figure's "Go deeper" panel says so.
6. **Writes `snapshot.json`.** It contains the points (ID, label, 2-D coordinates, example flag), the queries with neighbour IDs and similarities, the example's parent and child plan, and provenance: model, model version reported by the provider, dimensions, projection `pca-2`, generation date and source fixture IDs. Full vectors are **not** committed; they would add about 2.5 MB and the page doesn't need them.

**Alternatives considered:**
- **UMAP or t-SNE.** Better-looking clusters, but needs a dependency and is non-deterministic. PCA is honest and reproducible, and the spec already requires neighbours to come from full-dimensional cosine similarity, so the 2-D layout is only a map.
- **Embedding at page load.** Violates the static-page requirement.

### D6. Keeping figures true to the pipeline

`numbers.ts` exports the figure constants. A drift test (`numbers.test.ts`) asserts:

- **Fit Check settings** equal the defaults in `app/lib/jdFit/config.ts`: search depth, matches per requirement, experiences per requirement, requirements per batch, batch and retrieval concurrency, context characters and maximum requirements. The test runs with the corresponding environment variables unset.
- **Chunk sizes** (parent maximum, child target and child maximum) and the task type equal the defaults in `parentPlanning.ts`.
- **The RRF constant** equals the constant in the hybrid search migration, found by parsing `1 / (60 + rank)`-style text in the SQL file. The test fails if the pattern is no longer found, so a reworded migration forces a deliberate update.
- **Embedding dimensions** equal 1536 as used by `app/lib/gemini.ts`.
- **The example plan** in `snapshot.json` equals a fresh run of the real planners on `example.ts` (no network). Header-rule changes therefore fail the test until the snapshot is regenerated.

The client chunking figure uses `model/chunking.ts`, a small splitter for the target-size control. A test asserts that at the default target it produces the same split points as the real child planner for the example text.

### D7. Schematic animations for app screens

The Review, Approve and Open in source schematics are built from the same vocabulary shapes (blocks and chips). They contain no real button labels or layout. Their copy describes the behaviour in the in-app-help and jd-fit-workspace-ui specs in general terms ("a block can be added to an experience or excluded"), so UI copy changes don't make them stale.

### D8. Top bar with four destinations

- `NAV` gains `howItWorks: "How it works"`, and `DESTINATIONS` inserts it before Help.
- Below 640 px the destination shows a compact visible form, a small "pipeline" icon from `app/components/icons.tsx`, with `aria-label="How it works"`. The full label is shown from `sm:` up.
- Horizontal gaps stay as today. The browser test measures the 375 px row for no horizontal scroll.
- **Alternative considered: a shorter word such as "Pipeline" on phones.** It still overflowed by estimate at 375 px together with the other three labels, the pill and the avatar. An icon is the smallest form that keeps the destination discoverable.

### D9. Tests and documentation

- **Unit suite.** `npm run test:pipeline-explainer` uses `tsconfig.pipeline-explainer-tests.json` and covers `app/lib/pipelineExplainer/**`: figure models, the drift test, the snapshot shape and content invariants (every act has a callout and an "In the code" list, and every step has a caption). It is added to CI after `test:rag-eval`.
- **Browser test.** `scripts/test-browser.mjs` gains checks that:
  - `/how-it-works` renders with the experience API routes blocked;
  - no `/api/*` request is made while every figure is stepped to its end;
  - the hybrid-search keyword switch and the `k` slider change the fused order;
  - reduced-motion emulation still steps figures;
  - the mini-map is visible at 1280 px and absent at 375 px;
  - the top bar shows four destinations with no horizontal scroll at 375 px.
- **Docs and screenshots.**
  - The README "Pages" section gains the page.
  - `app/lib/pipelineExplainer/README.md` documents the snapshot command, the drift test and how to add a figure.
  - `capture:screenshots` gains one image of the page.

### Evaluation plan

Not applicable. The change touches no prompt, model, model setting, response schema, chunking, embedding, search or scorer. It reads configuration defaults and runs the existing planners on synthetic text only. No baseline or candidate runs are needed.

### D10. Decisions made during implementation

- **No `<ViewTransition>` (revises D2).** While a view transition plays, the browser covers the page with its snapshot overlay, so clicks on Next during a step's animation were dropped; the browser test caught it. Step movement is CSS only: transitions on colour, opacity, size and transform, plus short entrance keyframes. Step updates are functional, so quick repeated clicks are never lost. No animation library was needed.
- **Snapshot CLI (revises D5).** The generator is a TypeScript CLI, `app/lib/pipelineExplainer/cli/snapshot.ts`, compiled with the explainer's test `tsconfig` like the rag-eval CLIs: `npm run explainer:snapshot`. It refuses to run without a Gemini key. With `-- --example-only` it refreshes only the deterministic part, keeping any existing embeddings.
- **Real pipeline output in the snapshot.** `example` in `snapshot.json` comes from the real extraction, `resolveQuoteReferencesTolerantly`, the parent and child planners and the header builder (`examplePipeline.ts`). `snapshot.test.ts` re-runs them and fails if the committed copy differs. It also checks that the figure's chunking model reproduces the real split.
- **Hybrid search ranks (revises D5).** The hybrid figure uses authored vector ranks over eight short synthetic passages, so it works without the embedding snapshot and shows the exact-term case clearly. Its keyword side applies the SQL rule (each key term matched as a whole-token phrase). The figure's "Go deeper" panel says the vector ranks are illustrative.
- **Context packing honesty.** `context.ts` packs in priority order but does not guarantee every requirement keeps its best experience at every budget: a large first experience can crowd out the next. The figure's model has the same behaviour, and the test checks the budgets the spec scenario describes rather than claiming a guarantee.
- **Chunk cuts.** The real splitter takes the latest break of any kind before the target, which is usually a space, not a sentence end. The spec, the page and the README say so; the README's earlier "split at paragraph or sentence boundaries" was corrected.
- **Two "How it works" links on `/experience` (D8).** The Experience list keeps its existing "How it works" link to `/help#experience` (jd-fit-workspace-ui), and the top bar now has a destination with the same name. They sit in different landmarks (Primary navigation and main), and the shell browser test scopes the list link to `main`. Renaming the list link would change an existing requirement, so it is left for a separate decision.
- **Local browser runs.** This container's preinstalled Chromium matches a different Playwright version than the project pins, so the browser suite ran with `PLAYWRIGHT_MODULE_PATH` pointing at the preinstalled Playwright. CI installs its own browser and is unaffected.

## Risks / Trade-offs

- **[Figures drift from the pipeline as it evolves]** → The D6 drift test covers numbers and header rules. Prose cannot be tested mechanically, so the explainer README tells future changes to the pipeline to check the page. The proposal template rule about evaluations already makes pipeline changes visible.
- **[`<ViewTransition>` support varies by browser]** → Every figure is fully understandable without the animation: states and captions carry the meaning. CSS transitions cover in-figure motion everywhere.
- **[PCA layout can look unclustered]** → The figure says positions are approximate. Highlighted neighbours come from full-dimensional similarity. The script can choose which two components to show, recorded in provenance, if the first two separate poorly.
- **[Snapshot regeneration needs a Gemini key and changes figure positions]** → Regeneration is manual and committed with provenance, and the page never depends on the network.
- **[Large page weight from eleven figures]** → Figures are client components, each split with `next/dynamic` so only code for figures near the viewport loads early. The snapshot (without full vectors) stays well under 100 kB.
- **[Top bar crowding at 375 px]** → An icon form below 640 px plus a browser test at 375 px.
- **[Simplified keyword ranking differs from `ts_rank`]** → Disclosed in the figure. The fused ranks the figure teaches depend on rank order, which the simplification preserves for the synthetic example.

## Migration Plan

No data migration. The change ships as one pull request. Rollback is reverting it, which removes the route and the top-bar destination; nothing else depends on the page.

## Open Questions

- The exact icon for the compact top-bar destination can be chosen during implementation within D8.
- Which two PCA components to plot is decided when the snapshot is first generated and recorded in its provenance.
