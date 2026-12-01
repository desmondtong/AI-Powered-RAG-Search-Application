# Proposal

> **Status: baseline for discussion, revised 2026-12-01 after change 1.** Phase 1 (measurement) is agreed in principle. Phase 2 is chosen from Phase 1's numbers, and this change is revised with `openspec-update-change` to keep only the chosen options before any Phase 2 code is written. It depends on `improve-experience-extraction-and-review` landing first, because that change alters which passages are indexed.

## Why

Fit Check finds evidence in three steps, and evidence can be lost at each one:

1. **Search.** Each requirement's search phrase is embedded and matched against approved child chunks by vector similarity (`match_approved_experience_chunks`, top 8, no similarity cutoff). A passage ranked 9th is never seen. Vector-only search is known to be weak on exact rare terms such as tool names.
2. **Context trim.** The hits for every requirement are deduplicated and packed round-robin into 16,000 characters. With up to 20 requirements × 8 hits, this trim can drop more evidence than the top-8 cut does.
3. **Judging.** One LLM call labels each requirement strong, partial, weak or missing from the passages it was given. A requirement that needs a total across several experiences ("5+ years of Python") or a record type ("a bachelor's degree") is hard to answer from a handful of passages, however good the search is.

Change 1 makes the first two losses more likely, and it opens a fix for the third:
- It indexes more of each document (goals, reflections, education and rescued blocks). In the live eval, distractor precision fell from 0.92 to 0.69.
- It adds grounded `skills` to evidence items, and periods and education to the approved records.

The current live eval can't see any of this. Each fixture holds only a handful of passages, so the right one is always in the top 8 and retrieval recall saturates at 1. The eval also doesn't check whether a requirement's label is the expected one. At about 200 evidence items, the whole approved corpus fits in one judge call, which gives a measurable ceiling to compare retrieval against.

## What Changes

- **Phase 1: measure where evidence is lost.**
  - Record the rank of each expected passage. Report recall at the production depth (8), at a wider depth (30), and whether the passage actually reached the judge after the context trim.
  - Score each requirement's label against expected labels in the fixtures.
  - Add a ceiling run, used in evaluation only, that sends the whole approved fixture corpus to the judge without retrieval.
  - Add fixtures with:
    - exact tool or platform terms
    - paraphrases that share no key terms with the evidence
    - aggregate requirements (years with a skill, a degree)
  - Add a synthetic corpus at realistic scale (about 200 evidence items across several documents, with near-duplicate distractors).
  - Add a private run over the owner's own approved documents and a real JD, with hand-picked expected passages. It is stored only under the git-ignored `.rag-eval/private/`.
- **Phase 2: fix only the loss Phase 1 measures.** Candidate options, cheapest first:
  - **A. Deeper search and a larger context budget.** Search at depth 30 and raise the character budget so the judge sees more candidates.
  - **B. Structured facts for aggregate requirements.** The requirement extractor marks a requirement as aggregate. Code computes the fact from approved records, for example merged periods per skill or education entries, and sends it to the judge along with the passages it came from. Citations stay passage handles.
  - **C. Exact-term search.** Either a lookup from grounded skill terms to evidence items, or hybrid full-text and vector search fused by Reciprocal Rank Fusion.
  - **D. Diversity cap.** Limit how many hits per requirement can come from one experience.
  - **E. Reranking.** Only if A can't be afforded (cost or deadline) and the right passage is still found below the cut.
  - **F. Send the whole approved corpus to the judge.** Only if the ceiling run clearly beats every retrieval option and the corpus stays small.
- **Deferred, revisited after Phase 1:**
  - several search queries per requirement (multi-query or hypothetical-passage queries)
  - parent passages sent to the judge

## Capabilities

### New Capabilities
- None.

### Modified Capabilities
- `rag-quality-evals`: Phase 1 measurement:
  - recall at three points with per-passage rank
  - expected-label agreement
  - the full-corpus ceiling run
  - new fixture kinds and a scale corpus
  - private real-corpus runs
- Phase 2 spec deltas are written when the options are chosen. They are expected to touch `jd-fit-evaluation` (options A, B, D, E, F) and `project-evidence-index` (option C).

## Impact

- **Phase 1:**
  - `app/lib/ragQualityEvals/`: metrics, adapters, live runner, fixtures and fixture schema, corpus seeding, reports and README
  - `docs/evals/` for the baseline runs
  - No production code changes and no data changes beyond the seeded `rag-eval__` sources, which are torn down after each session.
- **Phase 2, depending on the options chosen:**
  - `app/lib/jdFit/` (`config.ts`, `retrieval.ts`, `context.ts`, `requirements.ts`, `report.ts`, the README)
  - `app/lib/experience/approvedSearch.ts`
  - possibly a Supabase migration (option C hybrid)
- **UI:** none expected. The report shape and citation captions stay the same. Option B may add a short fact line to a rationale, and a browser check covers it if chosen.
