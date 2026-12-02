# Design

## Context

**Fit Check today** (`app/lib/jdFit/evaluate.ts`):
- `extractJdRequirements` (`jd-fit-requirements-v1`) returns `text`, `importance` and a `retrieval_query` under 15 words. More than `JD_FIT_MAX_REQUIREMENTS` (20) is rejected with 422.
- `retrieveRequirementEvidence` embeds each query (`gemini-embedding-001`, 1536 dimensions, `RETRIEVAL_QUERY`) and calls `match_approved_experience_chunks` (cosine over HNSW, threshold -1, top 8).
- `buildEvidenceContext` dedupes hits and packs child passages round-robin by rank into 16,000 characters.
- `resolveCitationLabels` reads approved content for the retrieved revisions only, to attach labels and passage context.
- `generateFitReport` (`jd-fit-report-v2`) judges all requirements in one call with one repair attempt; validation rejects unknown handles and downgrades unsupported labels.

**What extraction now provides** (no change in this change):
- Experiences: type (`project`, `general-experience`, `education`), title, organization, role, period (free-text start and end, `precision` of year, month, quarter, label or unknown), technologies.
- Evidence items: one of nine kinds, attribution, activity status, grounded `skills`.
- Indexing: one parent per experience (partitioned above 12,000 characters); one child per evidence source span (about 255 characters on average). Child metadata carries `logical_experience_id`, evidence logical IDs, kinds, attributions, activity statuses and the contextual headers. `embedding_text` is those headers followed by the exact child text.

**Scale:** 2 of 7 files indexed today (60 passages, 15,290 characters); all 7 are expected to reach about 200 passages and 54,000 characters.

## Goals / Non-Goals

**Goals:**
- Search stays the step that decides what the judge reads, and its quality is measured against a whole-library ceiling.
- Retrieval uses the structure extraction produces: experiences as the unit of reading, exact terms for keyword search, periods and education for computed facts.
- Remove the 20-requirement cap's main cause (one judge call) while keeping a bound.

**Non-Goals:**
- Any change to upload, extraction, parsing, review, approval, indexing, embedding model or dimensions.
- Changing the citation contract (passage handles), fit labels, approved-only eligibility or the report UI.
- Skill synonyms ("k8s" = "Kubernetes"), cross-encoder reranking, multi-query search. Revisited after the evaluation.
- Shipping the whole-library path in production. It exists only as the evaluation ceiling.

## Decisions

### D1. Typed requirements (`jd-fit-requirements-v2`)
Each requirement adds:

| Field | Values |
|---|---|
| `category` | `technical-skill`, `responsibility`, `years-of-experience`, `education`, `soft-skill` |
| `key_terms` | 0-5 exact tool, platform, method or credential names as written in the JD |
| `years` | for `years-of-experience` only: `{ term, minimum }`, else null |

`retrieval_query` stays. Validation trims and dedupes `key_terms` case-insensitively and drops `years` on other categories rather than failing.

**Alternative:** derive key terms in code from `retrieval_query`. Rejected: no reliable way to tell tool names from filler words.

### D2. Hybrid passage search
**Migration:**
- `document_chunks.fts tsvector GENERATED ALWAYS AS (to_tsvector('simple', embedding_text)) STORED`, GIN index.
- New function `match_approved_experience_chunks_hybrid(query_embedding, key_terms text[], match_count, source_ids)` with the same eligibility joins, row shape and grants as the existing function, plus `vector_rank`, `keyword_rank` and `fused_score`. The existing function stays for rollback and baselines.

**Behavior:**
- Vector side: top 30 by cosine distance.
- Keyword side: each term becomes `phraseto_tsquery('simple', term)`, joined with OR, ranked with `ts_rank_cd`, top 30. No terms means vector only.
- Fusion: `1 / (60 + rank)` summed across the sides; return the top `match_count` (30).

**Why `embedding_text`:** its headers carry organization, technologies and skills. A header term repeats on every passage of an experience, which over-weights passages in passage ranking but is correct for choosing experiences (D3), the unit that matters here. The `simple` configuration keeps tool names unstemmed.

**Alternatives:** BM25 extensions (not on Supabase by default; ranks are all RRF uses); keyword search on `child_text` only (misses skills that appear only in headers).

### D3. Search picks experiences; the judge reads them whole
**Per requirement:**
1. Hybrid search returns up to 30 passages.
2. Group by experience key `(source_id, revision_id, logical_experience_id)`. Score each by its best fused rank; break ties by hit count, then first appearance.
3. Keep the top `JD_FIT_EXPERIENCES_PER_REQUIREMENT` (3).

**Expansion read:** `read_approved_experience_passages(experience keys)` returns every active passage of those experiences in parent and chunk order, with the same eligibility rules as search. A key that is no longer active returns nothing and is counted in diagnostics.

**Packing per batch (D5):**
- Round-robin across the batch's requirements by experience rank, so each requirement gets its best experience before any gets a second.
- An experience that doesn't fit whole falls back to its hit passages only, marked partial.
- Budget `JD_FIT_CONTEXT_CHARACTERS` rises to 48,000 per batch.

**Judge payload (`jd-fit-report-v3`):** evidence grouped by experience: approved context once (title, type, organization, role, period, technologies), then each passage with its handle, kinds, attribution, activity status and skills. Each requirement lists `retrieved_evidence_handles`: its facts' backing passages, then the passages search matched to it. Expanded passages are citable but not listed, and the prompt says the evidence is one shared pool where most passages are unrelated to any one requirement. (Listing every passage of a chosen experience as a candidate led the judge to read unrelated work as evidence against a requirement; see the B2 run.)

**Handles** are assigned once per report, so a passage used by two batches keeps one handle. Validation checks each batch's citations against that batch's handles.

**Alternative:** send hit passages plus `parent_text`. Rejected: parent text isn't split into citable handles, so the judge could cite text no handle covers.

### D4. Computed facts
`app/lib/jdFit/facts.ts` reads approved content for every active indexed source (new ingestion read, same eligibility as search).

**Years** (`years-of-experience` with a term):
- Match experiences whose technologies, or whose evidence items' skills, contain the term (case-folded, whitespace collapsed, exact).
- Parse periods: precision `year`, `month` or `quarter`, with start and end values. An end of "present", "current", "now" or "ongoing" counts to today. Precision `label` or `unknown`, or an unparseable value, makes that experience unknown.
- Merge overlapping intervals by month and report total years to one decimal, the minimum from the JD, and the number of matched experiences with unknown periods.

**Education:** every approved `education` experience, with title and organization.

**Sending facts:** each fact is a `facts` entry tied to a requirement and lists the handles of the passages it came from (for years, the passages of the evidence items naming the term). Those passages are added to the batch context ahead of packing. The judge may cite the fact's handles; it can't cite the fact itself.

**Judge rules (v3):** a fact is computed from approved records; a total below the minimum can't be strong; unknown periods are not evidence.

### D5. Batched judging
- Requirements in JD order split into batches of `JD_FIT_REQUIREMENTS_PER_BATCH` (10), run at most 3 at a time within `JD_FIT_DEADLINE_MS`.
- Each batch has its own context, one repair attempt and the existing validation.
- Any batch failure fails the evaluation with its error code; no partial report.
- `JD_FIT_MAX_REQUIREMENTS` rises to 40.

### D6. Diagnostics
Add the retrieval version (`hybrid-rrf-v1`), the facts version, batch count, experiences selected, whole and partial experiences, passages expanded, stale experience keys and context characters per batch. No passage or JD text.

### D7. Evaluation harness (built first)
**Measures per expected anchor:**

| Measure | Meaning |
|---|---|
| `anchor_rank` | rank in the fused search list (depth 30); vector and keyword ranks also recorded |
| `experience_selected` | the anchor's experience is among the requirement's selected experiences |
| `reached_judge` | the anchor's passage is in its batch's context |
| `label_agreement` | the assessed label is in the fixture's expected label set |

**Ceiling mode** (`--ceiling`, eval only): every approved passage of the evaluated sources, grouped by experience, with no search and no budget, judged by the same v3 prompt in the same batches. On main, before D1-D6 exist, it runs with the v2 prompt and the same ungrouped passage format, so the baseline ceiling is comparable.

**Fixtures** (synthetic):
- exact-term among similar passages
- paraphrase with no shared key terms
- years across overlapping periods, including an ongoing one and an imprecise one
- degree backed by an education experience
- a scale library of about 200 evidence items across about 7 documents with near-duplicate distractors

Every requirement carries `expected_fit` (a non-empty label set); the fixture schema version is bumped.

### Evaluation plan
- **Baseline:** current main, with only the D7 harness added and no production change: `eval:rag:live --repeat 3 --decision` normal and `--ceiling`, on the existing fixtures plus the new ones.
- **Candidates**, each cumulative and run the same way:

  | Candidate | Adds |
  |---|---|
  | H | D1 key terms and D2 hybrid search, passages packed as today |
  | X | H plus D3 experience expansion and the v3 judge |
  | F | X plus D4 facts |
  | B | F plus D5 batching |

- **Deciding measures:** `label_agreement` (primary), `reached_judge`, `anchor_rank` at 8 and 30, citation validity, unsupported claims, distractor precision, latency and judge input tokens.
- **Decision rule:**
  - A candidate is kept if its `label_agreement` median is not below the previous step's, and citation validity and unsupported claims do not regress.
  - The change is done when `label_agreement` is within 0.05 of the ceiling's median, or after B with the remaining gap recorded.
  - The baseline (`20261202-0913-live-baseline`) already matched the ceiling on `label_agreement` (median 1, aggregate 0.97 / 1 / 1 for both), so the fixtures cannot show label gains. Decided 2026-12-02: build all four candidates anyway, keeping each unless it regresses `label_agreement`, citation validity or unsupported claims. Distractor precision and `recall_at_8` are reported as secondary signals.
  - Any candidate that regresses is reverted before the next is built.
  - Each run is copied to `docs/evals/` with a row in its README, compared with `eval:compare`, and the choice is recorded in the jd-fit README.

## Risks / Trade-offs

- **Header terms skew keyword ranking toward large experiences.** Mitigated by ranking experiences on their best passage, not hit count, and by the exact-term fixtures.
- **Whole experiences crowd the budget.** Partial fallback (D3) and 48,000 characters per batch; measured by `reached_judge`.
- **Period parsing undercounts years** when a term appears under a synonym or a period is imprecise. Unknowns are reported, never guessed; synonyms are a non-goal for now.
- **More model calls per report** (up to 4 batches for 40 requirements). They run concurrently, within the existing deadline.
- **The ceiling is optimistic.** It's used only as an upper bound, never shipped.

## Migration Plan

- One forward migration adds the column, index and two functions. The rollback migration drops them; the existing search function is untouched.
- Prompt and contract versions bump (`jd-fit-requirements-v2`, `jd-fit-report-v3`). Rolling back a code commit restores the previous path.
- No data backfill: the generated column is computed from existing rows.

## Open Questions

- Whether to add a small synonym list after the exact-term fixtures run.
- Batch size (10) and experiences per requirement (3) are starting values, tuned by the candidate runs.
