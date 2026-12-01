# Design

> Baseline for discussion. Phase 2 decisions (D3, D4) are proposals that wait on Phase 1 numbers. Before implementing Phase 2, delete the spec deltas for any option not chosen and revise the tasks.

## Context

**Retrieval today:**
- Each JD requirement's `retrieval_query` is embedded with `gemini-embedding-001` (1536 dimensions, `RETRIEVAL_QUERY`).
- `match_approved_experience_chunks` orders eligible child chunks by cosine distance (HNSW index) with `match_threshold = -1` and `LIMIT 8` (`supabase/migrations/20261029071906_approved_experience_search.sql:116-118`, `app/lib/jdFit/config.ts:14,19`).
- Hits are deduplicated and fitted into 16k characters, round-robin by rank (`context.ts`).
- One Gemini call classifies fit. After change 1, it also receives each passage's approved context.

**Already in place:**
- Child `embedding_text` holds the contextual headers. After change 1 these are title, role, organization, period, technologies, kinds and skills.
- The eval harness already computes `retrieval_recall`, `distractor_precision` and ingestion-coverage misses (`ragQualityEvals/metrics.ts`).
- Live mode runs against a seeded synthetic corpus.

**Scale:** about 170 evidence items across 7 user files. At this size, wider candidate sets and LLM reranking are cheap in absolute terms.

## Goals / Non-Goals

**Goals:**
- Find out whether retrieval loses evidence and, if so, whether the loss is in ranking or in search.
- Fix only the loss that is measured.

**Non-Goals:**
- Changing the citation contract.
- Changing approved-only eligibility.
- Changing the fit labels.
- Changing the UI.
- Changing the embedding model or dimensions.
- Similarity cutoffs, which the judge already handles as `missing`.

## Decisions

### D1. Measure before building
Extend live evaluation to run each requirement's search at depth 30 and score recall at 8 and at 30 from the same result list, with the rank recorded per anchor. The deterministic mode scores scripted lists the same way.

Decision rule:

| Result | Action |
|---|---|
| recall@8 high (threshold set with the fixtures) | Stop. No Phase 2. |
| recall@30 clearly above recall@8 | Reranking (D4). |
| recall@30 also low | Hybrid search (D3), then re-measure before considering reranking. |

### D2. Fixtures that stress both failure modes
Add synthetic fixtures where:
- requirements name exact tool or platform terms that sit among many semantically similar passages, which is where vector-only search tends to fail
- requirements paraphrase with no shared key terms, which is where keyword search fails

These build on change 1's richer headers and skills.

### D3. Hybrid search (proposed)
**Index:** add `fts tsvector GENERATED ALWAYS AS (to_tsvector('simple', embedding_text)) STORED` to `document_chunks`, with a GIN index.
- The `simple` configuration avoids English stemming that would mangle tool names. Revisit if recall says otherwise.

**Search function:**
- Run two ranked lists over the same eligibility joins: full-text with `websearch_to_tsquery`, and vector.
- Take the top `k` (default 30) of each.
- Fuse them as `1/(60 + rank)` summed per chunk, then `LIMIT match_count`.
- Keep the function's signature and grants.
- Add a version string to diagnostics, for example `approved-search-hybrid-v1`.

**Why inside Postgres:** a single round trip, no new service, and eligibility stays in one place. This follows Supabase's documented hybrid-search pattern.

**Alternatives:**
- Sparse embeddings: these need a new model.
- Client-side fusion: two round trips and duplicated eligibility rules.

### D4. Reranking (proposed)
**Flow:** `retrieveRequirementEvidence` asks for `JD_FIT_RERANK_CANDIDATES` (default 30) and then reranks.
- The reranker is one batched Gemini call per evaluation.
- It receives all requirements and their candidate passages and returns ordered handles.
- The top `JD_FIT_MATCHES_PER_REQUIREMENT` (8) per requirement are kept.

**Bounds:**
- It is disabled by default (`JD_FIT_RERANK_ENABLED`).
- It takes a fixed share of the overall deadline.
- It falls back to retrieval order on failure.

**Alternative:** a hosted cross-encoder. That is a new external dependency and key, which isn't justified at this corpus size.

**Trade-off:** it overlaps with what the judge already does. The value exists only when D1 shows recall@30 well above recall@8.

### D5. Candidates deferred
- **Parent passage to the judge (small-to-big):** the parent is already fetched but not sent. It costs context budget, so measure report quality first.
- **Several retrieval queries per requirement (query expansion):** this raises recall at the cost of more searches.

Both are revisited after D1.

## Risks / Trade-offs

- **The synthetic fixtures don't reflect the real documents.** → Mirror the observed patterns from the 2026-12-01 diagnosis. Never commit real text.
- **Full-text search on header text over-weights repeated header terms,** such as a technology listed on every chunk of a project. → Measured through distractor precision. Consider indexing `child_text` plus skills only.
- **Reranking adds latency within the 120-second deadline.** → A deadline share, fallback, and disabled by default.
- **The migration on `document_chunks`.** → The generated column needs no backfill code. Rollback drops the column and index and restores the previous function.

## Migration Plan

- **Phase 1:** code only, no data changes.
- **Phase 2, hybrid:** one forward migration adding the column, index and revised function. Rollback is a migration restoring the previous function definition and dropping the column and index.
- **Phase 2, reranking:** configuration-gated. Rollback by disabling.

## Open Questions

- The recall@8 threshold that counts as "high". This is set when the fixtures are written in Phase 1 and doesn't change the approach.
