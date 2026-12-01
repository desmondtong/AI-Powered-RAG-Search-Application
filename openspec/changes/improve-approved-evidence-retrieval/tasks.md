# Tasks

> Start only after `improve-experience-extraction-and-review` is merged. Phase 2 groups are conditional: after group 2, revise this file and the spec deltas to keep only the chosen option.

## 1. Branch

- [ ] 1.1 Create branch `improve-approved-evidence-retrieval` from `main` after change 1 is merged, then run `git log --oneline -1 main` and confirm change 1's merge commit is included

## 2. Phase 1: measure retrieval depth

- [ ] 2.1 Add recall at the production depth and at a wider depth, with per-anchor rank, to `ragQualityEvals/metrics.ts` and the report output (design D1). Verify: new `metrics.test.ts` cases cover a hit at rank 12 (miss@8, hit@30) and a miss at both depths, and `npm run test:rag-eval` passes
- [ ] 2.2 Make live and offline retrieval adapters search at the wider depth while the production depth stays 8 for JD-fit itself. Verify: an adapter test asserts the depth passed to search and that the JD-fit config default is unchanged
- [ ] 2.3 Add synthetic exact-term and paraphrase fixtures with anchors (design D2). Verify: `fixtures.test.ts` passes and the fixture texts are synthetic
- [ ] 2.4 Reseed the live corpus and run `npm run eval:rag:live`, then record recall@8 and recall@30 per requirement in `design.md` under a new "Phase 1 results" section. Verify: the section exists with the numbers and the decision taken under D1's rule

## 3. Phase 2a: hybrid search (only if D1 points to search misses)

- [ ] 3.1 Add a migration with a generated `fts` column, a GIN index and the fused search function, with signature and grants unchanged (design D3). Verify: SQL checks in `supabase/checks/` show that eligibility exclusions still hold and that an exact-term query ranks its chunk first
- [ ] 3.2 Report the search version in JD-fit diagnostics and `approvedSearch.ts`. Verify `approvedSearch.test.ts` passes, then re-run the live eval and record the new recall in `design.md`

## 4. Phase 2b: reranking (only if D1 points to ranking losses)

- [ ] 4.1 Add a configuration-gated batched reranking step in `jdFit/retrieval.ts` with a deadline share and fallback (design D4). Verify: `retrieval.test.ts` covers reordering, fallback on failure and timeout, and the disabled default
- [ ] 4.2 Document the reranking settings in the jd-fit `README.md` Configured Limits table. Verify `docs.test.ts` passes, then re-run the live eval and record the new recall in `design.md`

## 5. Integration

- [ ] 5.1 Run `npm run lint`, `npx tsc --noEmit`, `npm run test:jd-fit`, `npm run test:experience`, `npm run test:rag-eval` and `npm run build`. Verify all pass, and that a Fit Check run in the browser returns a report with unchanged citation captions

## Workflow follow-up

- Archive the change as the last commit on the branch, then open the PR and rebase-merge once CI is green.
