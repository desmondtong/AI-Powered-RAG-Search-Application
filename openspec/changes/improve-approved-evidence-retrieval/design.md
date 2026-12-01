# Design

> Baseline for discussion, revised 2026-12-01 after change 1. Phase 2 options (D4–D9) are proposals that wait on Phase 1 numbers. Before implementing Phase 2, run `openspec-update-change` to keep only the chosen options, write their spec deltas and revise the tasks.

## Context

**Retrieval today:**
- Requirement extraction (`jd-fit-requirements-v1`) writes a `retrieval_query` of under 15 words for each requirement.
- That query is embedded with `gemini-embedding-001` (1536 dimensions, `RETRIEVAL_QUERY`).
- `match_approved_experience_chunks` orders eligible child chunks by cosine distance (HNSW) with `match_threshold = -1` and `LIMIT 8` (`supabase/migrations/20261029071906_approved_experience_search.sql`, `app/lib/jdFit/config.ts`).
- `buildEvidenceContext` (`app/lib/jdFit/context.ts`):
  - deduplicates hits across requirements
  - packs them round-robin by rank into `JD_FIT_CONTEXT_CHARACTERS` (16,000), so every requirement keeps its best hits before any requirement keeps more
  - records `trimmed_evidence_count` and `context_truncated`
- One judge call (`jd-fit-report-v2`, `gemini-3.5-flash-lite`) labels every requirement and cites passage handles. Each passage carries its approved context: title, type, organization, period, kinds, attribution and activity status. Validation rejects unknown handles and downgrades unsupported labels.

**What change 1 changed:**
- More of each document is indexed: goal, scope, reflection, education and rescued blocks.
- Child `embedding_text` headers now carry organization, period and skills.
- Evidence items carry grounded `skills` (each term occurs in the cited text).
- Live distractor precision went from 0.92 to 0.69, because passages that baseline B never indexed now compete.

**What the eval can and can't show** (`app/lib/ragQualityEvals/`):
- Recall, distractor precision, citation validity and unsupported claims are scored.
- Each live fixture holds a handful of passages, so recall saturates at 1.
- Expected fit labels exist only in scripted offline runs, and the live runs don't score them.

**Scale:** about 200 approved evidence items across 7 files. At that size the whole approved corpus fits in one flash-lite call.

## Goals / Non-Goals

**Goals:**
- Locate evidence loss at each stage (search, context trim, judging) on a corpus of realistic size.
- Measure label quality, not only citation safety.
- Fix only the losses that are measured, cheapest option first.

**Non-Goals:**
- Changing the citation contract: handles to approved passages.
- Changing approved-only eligibility, the fit labels or the report UI.
- Changing the embedding model or dimensions.
- Similarity cutoffs, which the judge already handles as `missing`.

## Decisions

### D1. Measure at three points, plus a ceiling
For every expected passage (anchor), the live and offline runners record:

| Measure | Meaning |
|---|---|
| `rank` | The anchor's rank in its requirement's search results, at search depth 30. |
| `recall@8` | The share of anchors ranked within 8 (production depth). |
| `recall@30` | The share of anchors ranked within 30. |
| `reached_judge` | The share of anchors present in the evidence context after the trim, with production settings. |
| `label_agreement` | The share of requirements whose label is in the fixture's expected set. |

Notes on these measures:
- The eval adapter searches at depth 30 once, and recall@8 is scored from the first 8 of the same list. The production pipeline then runs with its own settings, so `reached_judge` reflects production behavior.
- An expected label set allows more than one label (for example `strong` or `partial`) where reasonable reviewers would differ.

**Ceiling run.** An evaluation-only adapter replaces search with every approved passage of the fixture corpus, in a fixed order, and lifts the character budget so nothing is trimmed. The same judge then labels the requirements. Its `label_agreement` and citation metrics are the ceiling that retrieval options are compared against. It never runs in production code paths.

### D2. Fixtures and corpus at realistic scale
**New fixture kinds** (all synthetic):
- **exact-term:** the requirement names a tool that appears verbatim in one passage, among many semantically similar passages.
- **paraphrase:** the requirement shares no key terms with its evidence.
- **aggregate:** "N+ years with X" across several experiences whose periods overlap, and "a degree in Y" backed by an education experience.

**Scale corpus.** About 200 evidence items across about 7 documents, shaped like the owner's files:
- several projects and roles per document
- repeated technologies across projects
- near-duplicate distractor passages
- goals and reflections next to contributions

It is seeded through the existing `rag-eval:corpus seed` path and torn down after each session. Expected passages follow the existing anchor rules: an exact, unique substring of one paragraph.

Each requirement carries `expected_fit` (a non-empty set of labels). The fixture schema version is bumped.

### D3. Private real-corpus run
`eval:rag:live -- --private <dir>` reads a real JD and an `anchors.json` from a private directory:
- `anchors.json` maps each requirement to the owner's expected evidence logical IDs and an expected label set.
- The run searches the owner's approved sources only, with no seeded `rag-eval__` sources present.
- Output goes only to `.rag-eval/private/runs/`. Summaries carry counts, ranks and IDs, but no document or JD text, and they are never committed. This mirrors parse coverage `--private` from change 1.

### Phase 1 decision rule
All runs use `--repeat 3 --decision` and are compared with `eval:compare`.

| Finding (scale corpus, confirmed by the private run) | Option |
|---|---|
| `reached_judge` clearly below `recall@8` | A (larger budget) |
| `recall@30` clearly above `recall@8` | A (deeper search with a larger budget); E only if A breaks the cost or deadline bounds |
| Exact-term requirements miss at depth 30 | C |
| Aggregate requirements mislabelled, even in the ceiling run | B |
| Many hits for one requirement come from one experience while anchors from other experiences miss | D |
| Ceiling `label_agreement` well above every retrieval configuration after A–D | F |
| Recall and label agreement already near the ceiling | Stop. No Phase 2. |

Thresholds for "clearly" are set when the fixtures are written (Open Questions). The rule only picks options. Each chosen option is re-measured against the Phase 1 baseline before the next is considered.

### D4. Option A: deeper search, larger context budget (proposed)
**Changes:**
- Raise `JD_FIT_MATCHES_PER_REQUIREMENT` and `JD_FIT_CONTEXT_CHARACTERS`. Candidates are 30 and about 60,000 characters, measured on cost, latency and label agreement.
- Keep the round-robin packing, so the order of priority is unchanged.

**Why first:** two configuration values with no new component. The judge already reads each requirement next to each passage, which is what a reranker would do.

**Risk:** more distractors in the judge's input. That is measured by distractor precision and `label_agreement`.

### D5. Option B: structured facts for aggregate requirements (proposed)
**Requirement extraction (`jd-fit-requirements-v2`).** It adds `aggregate` to each requirement: null, or one of:
- `{ kind: "years", term }`
- `{ kind: "education", field? }`

**Computing the fact.** Code computes it from the active approved revisions, the same data `passageContextFor` already reads:
- **years:** the merged (non-overlapping) span of experience periods whose evidence items list `term` in grounded `skills` or `technologies`. Ongoing periods count up to today. Periods with unknown precision are reported as unknown, not guessed.
- **education:** education experiences, with their titles and organizations.

**Sending it to the judge.** Each fact is sent as a `facts` entry that lists the evidence handles it was derived from, and those passages are added to the context. The judge still cites passage handles, so the citation contract is unchanged.

**Alternative:** let the judge add up periods from passage context. That's rejected because it relies on the judge seeing every relevant experience and doing date arithmetic.

### D6. Option C: exact-term search (proposed)
Two variants, chosen by Phase 1 numbers:

**C1. Skills lookup.**
- An exact, case-folded match from the requirement's key terms to grounded skill terms of approved evidence items.
- Matching items are merged into the requirement's hits ahead of vector hits beyond the first few.
- There is no migration, and it avoids the header over-weighting risk.
- A small synonym list (for example "k8s" for "Kubernetes") is optional.

**C2. Hybrid search.**
- Add `fts tsvector GENERATED ALWAYS AS (to_tsvector('simple', embedding_text)) STORED` on `document_chunks` with a GIN index.
- Run full-text (`websearch_to_tsquery`) and vector search over the same eligibility joins, take the top 30 of each, and fuse them as `1/(60 + rank)`.
- Keep the function's signature and grants, and add a version string to diagnostics.
- The `simple` configuration avoids stemming tool names. If headers over-weight repeated terms, index `child_text` plus skills only.

**C1 is preferred if it closes the gap.** Its matching is exact, so it is cheap to test and needs no migration.

### D7. Option D: diversity cap (proposed)
At most `JD_FIT_MAX_HITS_PER_EXPERIENCE` (candidate: 3) of a requirement's hits come from one experience, applied after search and before packing. Remaining slots are filled in rank order from other experiences.

### D8. Option E: reranking (proposed, last resort)
**Flow:**
- Retrieve 30 candidates per requirement.
- Reorder them with one batched call, using either an LLM listwise reranker on the existing Gemini client or a hosted ranking model.
- Keep the production depth for the judge.

**Bounds:**
- It is configuration-gated and disabled by default.
- It has a fixed share of the deadline.
- It falls back to retrieval order on failure.

**When:** only when D4 can't be afforded.

### D9. Option F: whole approved corpus to the judge (proposed, conditional)
**Flow:**
- Skip search when the active approved corpus fits under a configured character limit.
- Pass every approved passage to the judge in a fixed order.
- Above the limit, fall back to retrieval.

**Cost:** it grows with the corpus, and it risks the judge overlooking passages in the middle of a long input.

**When:** only if the ceiling clearly beats retrieval after A–D.

### D10. Deferred
- **Several queries per requirement.** This means multi-query, or a hypothetical résumé-style passage to search with. Requirement extraction already rewrites the query, and the embedding already uses query and document task types.
- **Parent passage to the judge (small-to-big).** Change 1's passage context covers most of what it would add.

Both are revisited after Phase 1.

## Risks / Trade-offs

- **The synthetic scale corpus doesn't match real documents.** → Shape it on the diagnosed patterns, and confirm decisions with the private run. Never commit real text.
- **Seeding about 200 items through the real parse pipeline is slow and costs model calls.** → Seed once per session, reuse it across repeats, and tear it down at the end.
- **Expected labels are subjective.** → Use label sets, not single labels, and report agreement as a measure rather than a pass/fail gate until thresholds are agreed.
- **The ceiling run is optimistic,** because it has no trim and no search noise. → It is used only as an upper bound, never as a target to ship.
- **Option B's arithmetic is wrong when periods are imprecise.** → Unknown precision yields "unknown", and the judge rules treat unknown as not evidence.
- **Option C2 needs a migration on `document_chunks`.** → A generated column needs no backfill. Rollback drops the column and index and restores the previous function.

## Migration Plan

- **Phase 1:** evaluation code only. No production data changes.
- **Phase 2:**
  - A, D and E are configuration only. Roll back by reverting the values.
  - B is a prompt and contract version bump. Roll back by reverting the commit.
  - C2 is one forward migration with a matching rollback migration.

## Open Questions

- Thresholds for "clearly above" in the decision rule, and the minimum `label_agreement` that counts as near the ceiling. These are set with the fixtures.
- The character limit for option F, if it is ever chosen.
