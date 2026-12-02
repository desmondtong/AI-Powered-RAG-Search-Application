# Proposal

## Why

Fit Check retrieval was designed before the extraction rework and still treats evidence as unstructured text: one vector search per requirement, the 8 nearest passages, packed into 16,000 characters for one judge call. Extraction now produces structured approved records (experiences with type, organization, period and technologies; evidence items with kind, attribution, activity status and grounded skills), but retrieval uses them only as embedding header text, and the judge sees isolated passages of about 255 characters. Vector-only search is weak on exact tool names, "N+ years" and degree requirements depend on the judge doing date arithmetic over whatever passages happened to be retrieved, and a JD with more than 20 requirements is rejected. The goal is to keep search at the center of Fit Check while matching the accuracy of a judge that reads the whole approved library.

## What Changes

- **Typed requirements.** Requirement extraction (prompt v2) adds a `category` (technical skill, responsibility or domain, years of experience, education or credential, soft skill), up to 5 `key_terms` (exact tool, platform or skill names), and for years requirements the skill the years are counted for.
- **Hybrid passage search.** Approved search runs keyword search alongside vector search over the same eligible passages and fuses the two rankings with Reciprocal Rank Fusion. The keyword query is built from `key_terms`, so exact names match even when the embedding misses them.
- **Search picks experiences, the judge reads them whole.** Hits are grouped by experience and experiences are ranked by their best fused passage rank. Each selected experience is sent whole, with its approved context once and every active passage as a citable handle. Experiences are packed round-robin across requirements within a larger context budget, so each requirement keeps its best experience first.
- **Computed facts.** For years requirements, code merges the periods of experiences whose approved technologies or evidence skills include the term and reports the total, or "unknown" when a period is imprecise. For education requirements, code lists approved education experiences. Facts go to the judge with the passage handles they came from. Citations remain passage handles.
- **Batched judging.** Requirements are judged in concurrent batches within the existing deadline (report prompt v3, which reads evidence grouped by experience). The requirement limit rises from 20 to 40.
- **Evaluation first.** The eval harness gains, before any production change:
  - per-stage measures: anchor rank in fused search, experience selected, passage reached the judge
  - expected-label agreement
  - an eval-only ceiling run that sends the whole approved library with no search
  - exact-term, paraphrase, years and education fixtures, and a synthetic library of about 200 evidence items where ranking has to choose

  Candidates are accepted when label agreement is within a set margin of the ceiling.
- **Unchanged:** experience upload, extraction, parsing, review, approval and indexing; the embedding model and dimensions; approved-only eligibility; the citation contract; fit labels and the report UI.

## Capabilities

### New Capabilities
- None.

### Modified Capabilities
- `jd-fit-evaluation`: typed requirement extraction and the raised limit; hybrid, experience-level retrieval and context; computed facts; batched judging; new diagnostics.
- `project-evidence-index`: child chunk search becomes hybrid (keyword plus semantic, rank-fused).
- `structured-project-ingestion`: the approved-search contract gains a read of every active passage of selected experiences, with the same eligibility rules as search.
- `rag-quality-evals`: per-stage retrieval measures, label agreement, the ceiling run, retrieval stress fixtures and the scale library.

## Impact

- **Code:** `app/lib/jdFit/` (config, requirements, retrieval, context, report, a new facts module, README); `app/lib/experience/approvedSearch.ts` (hybrid search and experience expansion reads); `app/lib/ragQualityEvals/` (metrics, adapters, fixtures, ceiling mode, reports, README).
- **Database:** one forward migration: a generated full-text column and GIN index on `document_chunks`, a hybrid search function, and an experience-passage read function with the existing eligibility joins and grants, plus a rollback migration. Rows are computed from existing data; nothing is re-embedded or re-parsed.
- **API and UI:** the JD-fit request and report shapes are unchanged. Diagnostics gain retrieval and batch fields. Raising the requirement limit changes the limit message.
- **Evaluations:** live JD-fit applies, because requirement extraction, search, context assembly and the report prompt all change what the judge sees and how it labels. Parse coverage does not apply, because parsing, its prompt and the indexed passages are unchanged.
