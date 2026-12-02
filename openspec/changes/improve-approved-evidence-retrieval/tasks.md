# Tasks

> Candidates are cumulative (H, then X, F, B; design D7 Evaluation plan). Each is run and compared before the next is built; a candidate that regresses is reverted first.

## 1. Branch

- [x] 1.1 Create branch `improve-approved-evidence-retrieval` from `main` after change 1 is merged. Verify: `git log --oneline -1 main` shows change 1's archive commit

## 2. Evaluation harness and baseline (D7)

- [x] 2.1 Add per-anchor `anchor_rank` (fused, with vector and keyword ranks; vector rank only while search is vector-only), `experience_selected` and `reached_judge` to metrics, reports and `eval:compare`. Verify: `metrics.test.ts` covers rank 12 not selected, reached through expansion, trimmed by budget and reached directly; `npm run test:rag-eval` passes
- [x] 2.2 Add `expected_fit` label sets to the fixture schema (bump its version) and every fixture, and `label_agreement` to metrics and reports. Verify: `fixtureSchema.test.ts` rejects an empty set; `metrics.test.ts` covers agreeing and disagreeing labels
- [x] 2.3 Add the eval-only `--ceiling` mode: every approved passage of the evaluated sources, no search, no budget, same judge prompt and format as production. Verify: `readOnly.test.ts` shows no production module imports it; a runner test shows ceiling reports are labelled
- [ ] 2.4 Add exact-term, paraphrase, years (overlapping, ongoing, imprecise) and education fixtures, and the synthetic scale library of about 200 evidence items with near-duplicate distractors. Verify: `fixtures.test.ts` passes with every stress kind present
- [ ] 2.5 Baseline on current production code: seed, run `eval:rag:live -- --repeat 3 --decision` normal and `--ceiling`, copy both runs to `docs/evals/` with rows in `docs/evals/README.md`, tear down. Verify: both run directories exist and the README rows name the commit

## 3. Candidate H: typed requirements and hybrid search (D1, D2)

- [ ] 3.1 Requirement extraction v2 (`jd-fit-requirements-v2`): `category`, `key_terms`, `years`, with validation that trims and dedupes terms and drops `years` off its category. Verify: `requirements.test.ts` covers the three typed-extraction scenarios and the cleanup rules
- [ ] 3.2 Migration: generated `fts` column and GIN index on `document_chunks`, `match_approved_experience_chunks_hybrid` and `read_approved_experience_passages` with existing eligibility joins and grants, plus a rollback migration; apply to the Supabase project. Verify: SQL checks show eligibility on both functions, phrase matching for a multi-word term, vector-only results with no terms; advisors show no new warnings
- [ ] 3.3 Add the hybrid search helper to `approvedSearch.ts` and switch JD-fit retrieval to it with each requirement's key terms (depth 30, top 8 kept for H), with retrieval version `hybrid-rrf-v1` in diagnostics. Verify: `approvedSearch.test.ts` and `retrieval.test.ts` cover the hybrid scenarios; `npm run test:jd-fit` passes
- [ ] 3.4 Run candidate H like the baseline and compare with `eval:compare`; copy to `docs/evals/` with a README row. Verify: the comparison is recorded and H is kept or reverted under the decision rule

## 4. Candidate X: experience expansion and report v3 (D3)

- [ ] 4.1 Add the experience-passage read helper to `approvedSearch.ts`. Verify: tests cover order, lineage and a stale experience returning nothing
- [ ] 4.2 Group hits by experience, select the top `JD_FIT_EXPERIENCES_PER_REQUIREMENT`, expand, and pack round-robin with partial fallback within the raised budget; handles assigned once per report. Verify: `context.test` cases cover one-passage expansion, partial fallback, a stale experience and deterministic packing
- [ ] 4.3 Report prompt v3 (`jd-fit-report-v3`): evidence grouped by experience with role, technologies and per-passage skills. Verify: `report.test.ts` covers the "Several passages share an experience" scenario and context-null fallback
- [ ] 4.4 Switch the ceiling mode to the v3 grouped format. Verify: a runner test shows ceiling and normal runs use the same prompt version
- [ ] 4.5 Run candidate X, compare with H and the ceiling, record. Verify: as 3.4

## 5. Candidate F: computed facts (D4)

- [ ] 5.1 Add the active-approved-content read helper. Verify: a test shows only active indexed revisions of nondeleted sources return
- [ ] 5.2 `facts.ts`: term matching, period parsing, interval merging, unknown handling and education listing. Verify: tests cover overlap (5.0 years), imprecise, ongoing, below minimum and degree scenarios
- [ ] 5.3 Send facts with their handles, add their passages to context ahead of packing, and add the v3 fact rules. Verify: `report.test.ts` shows facts are not citable and a below-minimum total cannot be strong
- [ ] 5.4 Run candidate F, compare with X and the ceiling, record. Verify: as 3.4

## 6. Candidate B: batched judging (D5, D6)

- [ ] 6.1 Split requirements into batches of `JD_FIT_REQUIREMENTS_PER_BATCH`, run 3 at a time within the deadline, keep handles consistent, fail the whole evaluation on any batch failure, and raise `JD_FIT_MAX_REQUIREMENTS` to 40. Verify: `endToEnd.test.ts` covers 25 requirements, a shared passage and a failing batch
- [ ] 6.2 Add the D6 diagnostics. Verify: a test shows the new fields and no passage or JD text
- [ ] 6.3 Run candidate B and a final ceiling run, compare, record. Verify: as 3.4, and the remaining gap to the ceiling is stated

## 7. Integration

- [ ] 7.1 Run `npm run lint`, `npx tsc --noEmit`, `npm run test:jd-fit`, `npm run test:experience`, `npm run test:rag-eval`, `npm run eval:rag` and `npm run build`. Verify: all pass
- [ ] 7.2 Browser walkthrough of Fit Check: a JD with more than 20 requirements returns a report with unchanged citation captions, and the over-limit message shows the new limit. Verify: steps, URL and result recorded in the change notes
- [ ] 7.3 Decision record in the jd-fit `README.md` (candidates kept, runs in `docs/evals/`, measures before and after, gap to ceiling), and update its retrieval section. Verify: `docs.test.ts` passes

## Workflow follow-up

- Archive the change as the last commit on the branch, then open the PR and rebase-merge once CI is green.
