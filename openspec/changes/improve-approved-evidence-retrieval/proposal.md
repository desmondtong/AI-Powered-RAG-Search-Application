# Proposal

> **Status: baseline for discussion.** This captures what was discussed on 2026-12-01. Phase 1 (measurement) is agreed in principle. What Phase 2 contains (hybrid search, reranking, both or neither) is decided from Phase 1's numbers, and the specs and tasks here are revised to match before any implementation. It depends on `improve-experience-extraction-and-review` landing first, because that change alters which passages are indexed.

## Why

Fit Check retrieves evidence with dense vector search only:
- cosine similarity through `match_approved_experience_chunks`
- 8 hits per requirement and no similarity cutoff
- one query per requirement

The cut at 8 is final. A passage ranked 9th is never seen by the judge, and vector-only search is known to be weak on exact rare terms such as tool and platform names. Common practice is hybrid lexical and semantic search fused with Reciprocal Rank Fusion, optionally followed by a reranker. Whether either would help this corpus has not been measured. The corpus is small (about 170 evidence items), and the fit judge already reads each passage next to its requirement, so reranking only pays off when the right passage is found but ranked below the cut.

## What Changes

- **Phase 1: measure.**
  - Live retrieval evaluation reports recall at the production depth (8) and at a wider depth (30) per requirement and in aggregate.
  - Evaluation fixtures add requirements that name exact tool or platform terms, plus paraphrased requirements.
- **Phase 2: decide from the measurements.** The proposed options are:
  - **Hybrid search, if wider-depth recall is also low:** add a full-text index over each child chunk's embedding text, including the headers and skills that change 1 adds. Run lexical and vector search together and fuse them with Reciprocal Rank Fusion inside the approved-search function. The approved-only eligibility rules are unchanged.
  - **Reranking, if recall at 30 is clearly above recall at 8:** retrieve a wider candidate set per requirement, reorder it with a reranker that reads requirement and passage together, and keep the production depth for the judge.
  - **Neither, if recall at 8 is already high.**
- **Further candidates discussed but not yet scoped:**
  - sending parent context to the judge
  - several retrieval queries per requirement

## Capabilities

### New Capabilities
- None.

### Modified Capabilities
- `rag-quality-evals`: reports retrieval recall at production and wider depths.
- `project-evidence-index`: hybrid lexical and semantic search over child evidence chunks (Phase 2 option).
- `jd-fit-evaluation`: optional candidate reranking before context building (Phase 2 option).

## Impact

- **Evaluations:** `app/lib/ragQualityEvals/`: `metrics.ts`, `live.ts`, `adapters.ts`, fixtures and the README.
- **If hybrid search is chosen:**
  - a new Supabase migration: a generated `tsvector` column and GIN index on `document_chunks`, and a revised `match_approved_experience_chunks`, or a new hybrid function with the same eligibility rules and grants
  - `app/lib/experience/approvedSearch.ts`
- **If reranking is chosen:**
  - `app/lib/jdFit/retrieval.ts` and `config.ts`
  - a new reranking step with its own deadline share and diagnostics
  - the jd-fit `README.md`
- **UI:** none. The report shape and citations are unchanged.
- **Data:** a migration on `document_chunks` (hybrid only). There is no re-embedding, because the full-text column derives from the existing `embedding_text`.
