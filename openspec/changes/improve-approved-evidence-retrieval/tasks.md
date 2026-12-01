# Tasks

> Start only after `improve-experience-extraction-and-review` is merged. Group 3 revises this change to keep only the Phase 2 options that Phase 1 selects. Group 4 is then rewritten from those options.

## 1. Branch

- [ ] 1.1 Create branch `improve-approved-evidence-retrieval` from `main` after change 1 is merged. Verify: `git log --oneline -1 main` includes change 1's merge commit

## 2. Phase 1: measure where evidence is lost

- [ ] 2.1 Add per-anchor rank, recall@8, recall@30 and `reached_judge` to `ragQualityEvals/metrics.ts`, the reports and `eval:compare` (design D1). Verify: new `metrics.test.ts` cases cover these four outcomes, and `npm run test:rag-eval` passes:
  - a hit at rank 12 (miss@8, hit@30)
  - a hit at rank 3 that is trimmed by the budget
  - a miss at both depths
  - a hit that reaches the judge
- [ ] 2.2 Add `expected_fit` label sets to the fixture schema (bump the fixture schema version) and to every existing fixture, plus `label_agreement` in metrics and reports. Verify: `fixtureSchema.test.ts` rejects an empty label set, and `metrics.test.ts` covers agreeing and disagreeing labels
- [ ] 2.3 Make the live and offline adapters search at depth 30 for scoring, while the production pipeline keeps its own settings (design D1). Verify: an adapter test asserts the search depth, and that `JD_FIT_MATCHES_PER_REQUIREMENT` and `JD_FIT_CONTEXT_CHARACTERS` defaults are unchanged
- [ ] 2.4 Add the evaluation-only ceiling mode (`--ceiling`): every approved passage of the corpus in a fixed order, with no trim (design D1). Verify:
  - `readOnly.test.ts` shows no production module imports it
  - a runner test shows ceiling reports are labelled as such
- [ ] 2.5 Add exact-term, paraphrase and aggregate fixtures, and the synthetic scale corpus of about 200 items with near-duplicate distractors (design D2). Verify: `fixtures.test.ts` passes, each stress kind is present, and all text is synthetic
- [ ] 2.6 Add `--private <dir>` to the live retrieval run, with `anchors.json` (logical IDs and label sets), output only under `.rag-eval/private/runs/`, and a refusal when seeded sources exist (design D3). Verify:
  - a test shows the summary holds no passage or JD text
  - a test shows the refusal names the teardown command
  - the README documents the private run
- [ ] 2.7 Baseline: seed the scale corpus, then run live normal and ceiling runs with `--repeat 3 --decision`, plus one private run. Copy the synthetic runs to `docs/evals/` and compare them with `eval:compare`, then tear down. Record a "Phase 1 results" section in `design.md` with the decision taken under the D1 rule. Verify: the section names the selected options, or "no Phase 2"

## 3. Revise the change for Phase 2

- [ ] 3.1 Run `openspec-update-change` to keep only the selected options:
  - write their spec deltas (`jd-fit-evaluation` for A, B, D, E and F; `project-evidence-index` for C)
  - rewrite group 4 with one verifiable task per step
  - update the proposal's Capabilities

  Verify: `openspec validate improve-approved-evidence-retrieval --strict` passes, and no unselected option remains in specs or tasks

## 4. Phase 2: implement the selected options

- [ ] 4.1 Placeholder, replaced in 3.1. Each selected option is re-measured against the Phase 1 baseline with `eval:compare` before the next one starts

## 5. Integration

- [ ] 5.1 Run `npm run lint`, `npx tsc --noEmit`, `npm run test:jd-fit`, `npm run test:experience`, `npm run test:rag-eval`, `npm run eval:rag` and `npm run build`. Verify: all pass, and a Fit Check run in the browser returns a report with unchanged citation captions
- [ ] 5.2 Add a decision record to the jd-fit `README.md`: the options chosen, the baseline and final runs in `docs/evals/`, and the measures before and after. Verify: `docs.test.ts` passes

## Workflow follow-up

- Archive the change as the last commit on the branch, then open the PR and rebase-merge once CI is green.
