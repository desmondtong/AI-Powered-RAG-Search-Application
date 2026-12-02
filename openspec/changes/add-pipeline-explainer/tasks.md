# Tasks

## 1. Route, top bar and test scaffolding

- [x] 1.1 Add `NAV.howItWorks` ("How it works") and insert the destination before Help in `app/components/TopBar.tsx`. Below 640 px, show a compact icon form (new icon in `app/components/icons.tsx`) with `aria-label="How it works"`; from 640 px up, show the full label (design D8). Verify `/how-it-works` marks only that destination as current.
- [x] 1.2 Create `app/how-it-works/page.tsx` as a server component with metadata title "How it works", the heading, the introduction and the three act sections with anchors `#ingest`, `#index` and `#retrieve` (placeholder bodies). Verify `npm run build` lists the route as static.
- [x] 1.3 Add `tsconfig.pipeline-explainer-tests.json` and the `test:pipeline-explainer` script, and add the step to `.github/workflows/ci.yml` after `test:rag-eval`. Verify the suite runs green with one smoke test.
- [x] 1.4 Extend `scripts/test-browser.mjs` with three checks: the top bar has four destinations and no horizontal scroll at 375 px (the compact destination's accessible name is "How it works"); `/how-it-works` renders its heading and three acts with the experience API routes blocked; and `/how-it-works#retrieve` lands with the act heading visible below the top bar. Verify with `npm run test:browser`.
- [x] 1.5 Add the page to the README "Pages" section. Verify the README describes the four destinations.

## 2. Content model, vocabulary and shared figure frame

- [x] 2.1 Create `app/lib/pipelineExplainer/example.ts`: the running example's hand-authored approved revision (from the strong-match fixture text, including the sentence "Designed and built TypeScript REST APIs on Node.js for carrier dispatch, serving 40 partner integrations."), the job description, and its typed requirements, including one injected instruction. Verify with a unit test that every evidence span resolves to exact block text.
- [x] 2.2 Create `content.ts` with copy for each part of the page:
  - the overview stages (Extract, Parse, Review, Index, Search, Judge, Cite) and their anchors;
  - the acts' prose;
  - captions for every figure step;
  - one or more misconception callouts per act;
  - "Go deeper" texts;
  - an "In the code" list per act.

  Verify with a content test that every act has a callout and an "In the code" list, every step has a caption, and every "In the code" path exists on disk.
- [x] 2.3 Create `vocabulary.ts`, which maps each object kind (source block, evidence item, parent, child chunk, embedding vector, requirement, passage handle, citation) to token colours, a shape and a label (design D3). Verify with a unit test that every kind has a non-colour cue and that no two kinds share both colour and shape.
- [x] 2.4 Build the shared components in `app/how-it-works/_components/`:
  - `Figure`: Back, Next and Replay controls, "Step N of M", the caption, a polite live region, and `role="img"` with an `aria-label`;
  - `Legend`, `Callout` and `GoDeeper` (native `<details>`);
  - `OverviewMap` and `MiniMap` (IntersectionObserver; not rendered below 1024 px).

  Verify in the browser test that Next, Back and Replay move the step and update the caption, and that the mini-map follows scrolling at 1280 px and is absent at 375 px.
- [x] 2.5 Add the reduced-motion rules to `app/globals.css`: zero transition duration for explainer elements and `animation: none` on view-transition pseudo-elements under `prefers-reduced-motion: reduce`. Verify in the browser test with reduced-motion emulation that stepping still changes state and caption.

## 3. Numbers and drift protection

- [x] 3.1 Create `numbers.ts` with the figure constants (design D6): search depth, RRF constant, hits per requirement, experiences per requirement, requirements per batch, batch and retrieval concurrency, context budget, requirement limit, parent maximum, child target and maximum, and embedding dimensions.
- [x] 3.2 Add `numbers.test.ts`. It asserts each constant equals its default in `app/lib/jdFit/config.ts`, `app/lib/experience/parentPlanning.ts` and `app/lib/gemini.ts` (with the overriding environment variables unset), and that the RRF constant matches the hybrid search migration's SQL. Verify by temporarily changing one value locally and confirming the test fails with the stale name, then reverting.

## 4. Snapshot generation

- [x] 4.1 Write `scripts/generate-explainer-snapshot.mjs` (design D5). It:
  - plans the example with the real parent and child planners;
  - embeds the example's embedding texts, the strong-match passages and the scale library passages with `createEmbedding(..., "RETRIEVAL_DOCUMENT")`, and the three example queries with `RETRIEVAL_QUERY`;
  - ranks neighbours by full-dimensional cosine similarity;
  - projects to 2-D with deterministic PCA;
  - computes the simplified keyword ranks;
  - writes `app/lib/pipelineExplainer/snapshot.json` with provenance (model, provider-reported version, dimensions, projection, date, fixture IDs) and no full vectors.

  Add an `explainer:snapshot` npm script. Verify the script refuses to run without `GEMINI_API_KEY` and reads only synthetic fixtures.
- [ ] 4.2 Run the script once and commit `snapshot.json`. Record the chosen PCA components in provenance. Verify the file is under 100 kB and that the running example sentence is among the top neighbours of its query. **Blocked:** no Gemini key in this session (the credential request was declined). The real-pipeline `example` part is generated and committed with `-- --example-only`; the `embedding` part is `null` until `npm run explainer:snapshot` runs with a key.
- [x] 4.3 Add `snapshot.test.ts`. It validates the snapshot's shape and provenance, and asserts that the stored example parent and child plan equals a fresh run of the real planners on `example.ts` (no network). Verify it passes, and that it fails after a local edit to a header rule.
- [x] 4.4 Write `app/lib/pipelineExplainer/README.md` covering how to regenerate the snapshot, what the drift tests guard, how to add a figure, and a note that pipeline changes should re-check the page. Verify the documented command runs.

## 5. Act I: Ingest figures

- [x] 5.1 Implement the Extraction figure: file to ordered source blocks with IDs, kept word for word. Steps come from a pure model. Verify with a model unit test that block texts equal the example's blocks.
- [x] 5.2 Implement the Quote resolution figure, with steps for an exact match, a normalised match (quotes, dashes, spaces) and a whole-block fallback. Use `model/quoteResolution.ts`, which mirrors the documented resolution order. Verify with unit tests that each resolved span is a slice of the block and that the model's text is never used.
- [x] 5.3 Implement the Review and Approve schematic (design D7): abstract blocks become cited, structural, excluded or unassigned; approval unlocks after the last unassigned block is handled; then the content freezes. Verify in the browser test that the approval marker unlocks only on the final step.
- [x] 5.4 Write the Ingest act prose, its callout ("the model never writes the citation text"), the "Go deeper" panels and the "In the code" list. Verify the content test still passes.

## 6. Act II: Index figures

- [x] 6.1 Implement the Chunking figure with a child target-size slider, using `model/chunking.ts`. Verify with a unit test that the default target gives the same split points as the snapshot's real child plan, and that the parts reassemble the text with every cut after a natural break or at the maximum (the planner's real rule, which usually cuts at a space).
- [x] 6.2 Implement the Embedding text and citation text figure, with a header show/hide switch, using the snapshot's real embedding text. Add the misconception callout required by the spec. Verify in the browser test that toggling hides the headers while the cited text stays unchanged.
- [ ] 6.3 Implement the Embedding space figure: plot the snapshot points, offer a query picker and highlight neighbours from the stored full-dimensional ranks. Note that the 2-D layout is approximate, and show provenance in "Go deeper". Verify in the browser test that choosing the example query highlights the running example. **Partly blocked:** the figure, provenance panel and missing-snapshot notice are implemented, and the browser test covers the notice. The neighbour check runs once task 4.2 adds the embedding snapshot.
- [x] 6.4 Implement the "What search can see" figure, with draft, deleted and superseded toggles, using `model/eligibility.ts`. Verify with a unit test that each toggle removes the example's chunks from the searchable set, and in the browser test that "deleted" shows them as unreachable.
- [x] 6.5 Write the Index act prose, callouts, "Go deeper" panels and the "In the code" list. Verify the content test passes.

## 7. Act III: Retrieve and judge figures

- [x] 7.1 Implement the Typed requirements figure, which steps from the job description to requirements with category, key terms and retrieval query, and shows the injected instruction being ignored. Verify with a model unit test that the requirement count and fields match `example.ts`.
- [x] 7.2 Implement the Hybrid search figure: vector and keyword lists from the snapshot, fused by `model/rrf.ts` with a `k` slider (default from `numbers.ts`) and a keyword on/off switch. Verify with unit tests that fused scores equal `sum 1/(k + rank)` and that keyword-off equals the vector order. Verify in the browser test that the order changes with `k` and the switch.
- [x] 7.3 Implement the Context packing figure with a budget slider, using `model/packing.ts` (group by experience, keep the best N, round-robin across requirements, mark a partial experience when it doesn't fit whole). Verify with unit tests that every requirement keeps its best experience at any budget that fits one, and that a partial experience is marked.
- [x] 7.4 Implement the Computed facts figure: a timeline of period bars, overlapping months counted once, and the total compared with a years minimum, using `model/periods.ts`. Verify with unit tests for overlap, an ongoing end and an imprecise period counted as unknown.
- [x] 7.5 Implement the Validation figure, with steps for an unknown handle dropped, a positive label without a citation becoming missing, a rationale citing an uncited handle, and a years total below the minimum capped at partial. Use `model/validation.ts`. Verify each outcome with unit tests.
- [x] 7.6 Implement the Open in source schematic (design D7): a handle resolves to file, revision and span, and the highlight sweeps the sentence. Verify in the browser test that it reaches its final step.
- [x] 7.7 Write the Retrieve and judge act prose, callouts ("a fact is not evidence and cannot be cited"), "Go deeper" panels and the "In the code" list. Verify the content test passes.

## 8. Integration checks

- [x] 8.1 Run the browser test to step every figure to its end with request capture on. Verify no request goes to `/api/*`, Supabase or Gemini.
- [x] 8.2 Check performance and weight. Split figure components with `next/dynamic`. Verify `npm run build` succeeds and the page's first-load JavaScript is reported, then record it in the explainer README.
- [x] 8.3 Run a keyboard-only pass and a dark-appearance pass at 1280 px and 375 px in a real browser. Verify every control is reachable, every figure is legible in both themes and nothing scrolls horizontally, and record the walkthrough in the explainer README.
- [x] 8.4 Add a `/how-it-works` capture to `scripts/capture-screenshots.mjs` and regenerate the README image. Verify the image is written under `docs/images/`.
- [x] 8.5 Run the full gate: `npm run test:experience`, `test:jd-fit`, `test:rag-eval`, `test:pipeline-explainer`, `eval:rag`, `lint`, `npx tsc --noEmit`, `npm run build`, `npm run test:browser` and `openspec validate add-pipeline-explainer --strict`. Verify all pass.

## Workflow follow-up

- Archive the change after merge with `openspec-archive-change`, which syncs `pipeline-explainer` into `openspec/specs/` and updates `jd-fit-workspace-ui`.
- Decide public hosting of the page in a separate change.
