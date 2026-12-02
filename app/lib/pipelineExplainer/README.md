# Pipeline explainer

The "How it works" page (`/how-it-works`, capability `pipeline-explainer`) explains the RAG pipeline with interactive figures. It follows one synthetic sentence from an uploaded file to a cited Fit Check claim. The page is static: it makes no API request, reads no user data, and every figure uses data bundled with the app.

## Layout

| Path | What it holds |
| --- | --- |
| `app/how-it-works/page.tsx` | The page (server component): intro, overview map, legend, the three acts and their "In the code" lists |
| `app/how-it-works/_components/` | The figure frame (`Figure.tsx`: Back / Next / Replay, caption, live region), legend, callouts, overview map and mini-map |
| `app/how-it-works/_components/figures/` | One client component per figure, each loaded as its own chunk by `ExplainerFigure.tsx` |
| `content.ts` | All copy: acts, sections, step captions, misconceptions, "Go deeper" text and "In the code" lists |
| `example.ts` | The running example and the small synthetic datasets behind the hybrid search, packing, facts and validation figures |
| `numbers.ts` | Every pipeline number the page states or uses |
| `vocabulary.ts` | One colour, shape and tag per kind of data object |
| `model/` | Pure figure logic mirroring the pipeline: RRF, chunk splitting, packing, period merging, validation, eligibility |
| `examplePipeline.ts` | Runs the real extraction, quote resolution and planners over the example (Node only) |
| `snapshot.json` | Committed data: `example` from the real pipeline, `embedding` from real embeddings (or `null` until generated) |
| `cli/snapshot.ts` | Regenerates `snapshot.json` |

## What keeps the page true

`npm run test:pipeline-explainer` runs in CI. It fails when the page drifts from the pipeline:

- **Numbers.** `numbers.test.ts` compares every value in `numbers.ts` with the defaults in `app/lib/jdFit/config.ts`, `app/lib/jdFit/contracts.ts`, `app/lib/experience/parentPlanning.ts` and `app/lib/gemini.ts`, and the RRF constant and search depth with the hybrid search migration.
- **Real pipeline output.** `snapshot.test.ts` re-runs `examplePipeline.ts` and compares the result with the committed `example`. A change to block extraction, quote resolution, chunking or embedding headers therefore fails until the snapshot is regenerated. It also checks that the chunking figure's splitter reproduces the real split.
- **Models.** `models.test.ts` checks the figure models against the real `mergedMonths` and `periodInterval`, and checks the documented rules of RRF, packing, validation and eligibility.
- **Content.** `content.test.ts` checks that every act has a misconception callout, that every "In the code" path exists, and that every figure has captions and is placed once.

Prose cannot be checked mechanically. A change that alters pipeline behaviour should re-read the matching act in `content.ts`.

## Regenerating the snapshot

```bash
npm run explainer:snapshot                     # needs GEMINI_API_KEY; embeds about 200 synthetic passages
npm run explainer:snapshot -- --example-only   # no network; refreshes only the real-pipeline example
```

The full run does four things:
- It embeds the example's chunks (their real embedding text) and every rag-eval fixture paragraph, using `gemini-embedding-001` at 1,536 dimensions with `RETRIEVAL_DOCUMENT`, and three queries with `RETRIEVAL_QUERY`.
- It ranks neighbours by cosine similarity in the full space.
- It projects to 2-D with a deterministic PCA.
- It records provenance: model, dimensions, task types, projection, explained variance, date and fixtures.

Only synthetic text is read or sent, and full vectors are not written. Until the embedding part exists, the embedding figure shows a notice instead of a map.

## Adding a figure

1. Add its copy to `FIGURES` in `content.ts` (one caption per step) and place it in a section of `ACTS`.
2. Put any logic in `model/` with a unit test, mirroring the pipeline function it teaches.
3. Write the component in `app/how-it-works/_components/figures/`, wrap it in `Figure`, and give it a `describe` text equivalent.
4. Register it in `ExplainerFigure.tsx` and add a scenario to `explainer.browser.mjs`.

Figures are paced by the reader and never animate on their own. Motion is CSS only, removed under `prefers-reduced-motion`. React view transitions are not used: they cover the page while they play and swallow clicks.

## Verification, 2026-12-02

The page was checked in a real browser against `next start`, at 1280 px and 375 px and in light and dark mode. `explainer.browser.mjs` has 15 scenarios, and all of them pass. They cover:
- the page rendering with the API down and making no request of its own while every figure is stepped and every control used;
- the top-bar destination and act anchors;
- the overview map;
- Back, Next and Replay, and keyboard-only operation;
- the hybrid search `k` slider and keyword switch, the chunk size, the header switch, eligibility and the packing budget;
- the review, validation and Open in source steps, and the embedding notice;
- reduced motion, the mini-map, phone width and dark mode.

First-load JavaScript, measured with browser resource timing against `next start`:

| Page | Scripts | Decoded | Transferred |
| --- | --- | --- | --- |
| `/help` (baseline) | 14 | 824 KiB | 261 KiB |
| `/how-it-works` | 27 | 1,143 KiB | 363 KiB |

The extra 13 scripts are the figure chunks and the snapshot. That adds about 100 KiB transferred over a plain page. These numbers are without the embedding points, which add up to about 100 KB more.

The embedding snapshot was generated on 2026-12-02 with `npm run explainer:snapshot`. It holds 198 synthetic passages and three queries, and PCA components 1 and 2 explain 13% and 7% of the variance. For the running example's query, the running example is the nearest neighbour (cosine 0.724). With the snapshot in place, the `embedding-space` browser scenario checks the neighbour list instead of the notice.
