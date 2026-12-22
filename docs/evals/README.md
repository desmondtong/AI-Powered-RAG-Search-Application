# Decision runs

Evaluation runs whose numbers decide a default. Each folder is a run directory written by the harness in `app/lib/ragQualityEvals/` (see its README, "Decision runs"). All data here is synthetic fixture data; runs over real documents are never committed.

| Run | Evaluation | Configuration | Result (median of 3) | Notes |
| --- | --- | --- | --- | --- |
| `20261201-1514-parse-coverage-baseline-b` | Parse coverage | Baseline B: prompt `experience-structured-extraction-v2`, schema v1, `gemini-3.5-flash-lite` (what `gemini-flash-lite-latest` resolved to on 2026-12-01), no thinking, no gap check | content recall 0.81, 17 content blocks missed, 18 unassigned; the long three-project file misses 5 to 13 | Commit `9aebac7` |
| `20261201-1519-live-baseline-b` | Live JD-fit | Baseline B corpus parsed and judged with `gemini-3.5-flash-lite`, JD-fit prompts v1 | Every metric at its best value except distractor precision 0.92 | The first corpus seed failed on `strong-match` (structured extraction repair produced no valid draft); one reseed succeeded. The current JD-fit fixtures are small enough to saturate, so parse coverage is the discriminating evaluation for this change. |
| `20261201-1650-parse-coverage-c1` | Parse coverage | C1: prompt v3, gap check off, `gemini-3.5-flash-lite` | content recall 0.99, 1 missed, 0 unassigned | Commit `d78e5ea` |
| `20261201-1652-parse-coverage-c2` | Parse coverage | C2: C1 with gap check on | same as C1 | Gap check never ran |
| `20261201-1653-parse-coverage-c3a` | Parse coverage | C3a: C2 with thinking `low` | same as C1 | |
| `20261201-1655-parse-coverage-c3b` | Parse coverage | C3b: `gemini-3.8-flash`, thinking `low` | same as C1 | |
| `20261201-1728-parse-coverage-p-v4` | Parse coverage | P on prompt v4 | content recall 1, 0 missed | Commit `2d16c18` |
| `20261201-1805-parse-coverage-p-v5` | Parse coverage | P on prompt v5 with tolerant quote resolution | content recall 1, 0 missed | Commit `b7c3b01`; the chosen configuration |
| `20261201-1809-live-p` | Live JD-fit | Corpus parsed with P; judge context off | recall 1, unsupported claims 0, citation validity 0.91–1, distractor precision 0.69 | Distractor drop explained in the experience README decision record |
| `20261201-1810-live-p-plus-j` | Live JD-fit | Corpus parsed with P; judge context on | same, citation validity 1 | Judge context kept |
| `20261202-0913-live-baseline` | Live JD-fit | Retrieval baseline for `improve-approved-evidence-retrieval`: vector search, 8 matches, 16,000-character context, report prompt v2, 13 fixtures (with the stress and scale fixtures) | label agreement 1 (aggregate 0.97 / 1 / 1), citation validity 1, unsupported claims 0, distractor precision 0.64 | Commit `6c70e4e` |
| `20261202-0909-live-baseline-ceiling` | Live JD-fit ceiling | Same commit, whole seeded library sent to the judge with no search or budget | label agreement 1 (aggregate 0.97 / 1 / 1) | Commit `6c70e4e`; the baseline already matches the ceiling on label agreement |
| `20261202-0920-live-candidate-h` | Live JD-fit | H: typed requirements (`jd-fit-requirements-v2`) and hybrid search (`hybrid-rrf-v1`), 8 matches, report v2 | label agreement 0.97 (scale-b ScyllaDB judged missing in all 3 repeats with its anchor at rank 1), distractor precision 0.67, years retrieval recall 1 | Commit `a35688f`; comparison `live-baseline-vs-h` |
| `20261202-0925-live-candidate-x` | Live JD-fit | X: H plus experience grouping, top 3 experiences expanded whole, 30 matches, 48,000 characters, report v3 | label agreement 0.97 (0.91–0.97); strong-match and partial-match regress; one Kotlin experience misses the top 3 | Commit `86b4ecd`; comparison `live-h-vs-x` |
| `20261202-0930-live-candidate-x-ceiling` | Live JD-fit ceiling | X's ceiling: whole library, v3 prompt | label agreement 1 on every fixture | Commit `86b4ecd`; comparison `live-x-vs-x-ceiling` |
| `20261202-0935-live-candidate-x2` | Live JD-fit | X2: X with the best-supporting-evidence judge rule | label agreement 0.97 (0.91–0.97) | Commit `e3af22b` (eval-only commit, `86b4ecd` plus the rule from `542184a`); comparison `live-x-vs-x2` |
| `20261202-0935-live-candidate-f` | Live JD-fit | F: X2 plus computed years and education facts | label agreement 1 (0.94–1), citation validity 1, unsupported claims 0, every anchor reaches the judge; distractor precision 0.53 | Commit `cac0e9c` (eval-only commit, `006f52a` plus the rule); comparisons `live-x2-vs-f`, `live-baseline-vs-f` |
| `20261202-0940-live-candidate-b` | Live JD-fit | B: F plus batches of 10 and D6 diagnostics; every fixture fits one batch | label agreement 0.94 (0.94–0.97); strong-match and partial-match vary with identical judge inputs | Commit `542184a`; comparisons `live-f-vs-b`, `live-baseline-vs-b` |
| `20261202-0940-live-final-ceiling` | Live JD-fit ceiling | Final ceiling at `542184a` | label agreement 1 on every fixture and repeat | Commit `542184a`; comparison `live-b-vs-final-ceiling`; gap to B 0.06 |
| `20261202-0951-live-candidate-b2` | Live JD-fit | B2: B with each requirement listing only its matched passages (`retrieved_evidence_handles`) and the shared-pool judge rule | label agreement 0.97 (0.97–1); strong-match 1 in every repeat; one miss each in partial-match (Airflow judged missing) and years (Kotlin judged partial); citation validity 1, unsupported claims 0, distractor precision 0.53 | Commit `96648e0`; comparison `live-b-vs-b2`; the chosen configuration |
| `20261202-0951-live-final-ceiling-2` | Live JD-fit ceiling | Final ceiling at `96648e0` | label agreement 1 on every fixture and repeat | Commit `96648e0`; comparison `live-b2-vs-final-ceiling-2`; gap to B2 0.03, within the 0.05 rule |
| `20261219-0658-live-live-workspace-baseline` | Live JD-fit | Baseline for `add-public-demo-workspaces`: main at `1998fe4`, before the workspace migration; the eval corpus shares the experience tables with the owner's files | label agreement 1, citation validity 1, unsupported claims 0, every anchor reaches the judge, distractor precision 0.55 | Commit `1998fe4` |
| `20261219-1426-live-live-workspace-candidate` | Live JD-fit | Candidate: the same pipeline with the corpus seeded into its own `eval` workspace and every search filtered by workspace | label agreement 1, citation validity 1, unsupported claims 0, retrieval unchanged; reached-judge 0.97 (years: the Kotlin Multiplatform passage, ranked 4, missed the judge in all 3 repeats) | Comparison `live-workspace-baseline-vs-candidate`; the miss is explained in the experience README, "Workspace Isolation Decision Record" |
| `20261222-1424-live-investigator-baseline-2` | Live JD-fit | Baseline for `add-evidence-investigator`: the `main` pipeline on 17 fixtures (fixture schema v3, four investigation fixtures) | label agreement: existing 1 (0.97–1), investigation 0.71 (0.71–0.75), held out 0.79 (0.71–0.79); unsupported claims 0, every investigation anchor reaches the judge | Commit `6faaf8e`; under the 0.85 gate, so the agent has room to help. A first run at `0a21afd` had fixture faults and is not kept here; see the change's tasks |
| `20261222-1431-live-investigator-ceiling-2` | Live JD-fit ceiling | Same commit, whole library sent to the judge | label agreement: existing 1, investigation 0.54 (0.50–0.79), held out 0.43 (0.43–0.64) | Commit `6faaf8e`; comparison `live-investigator-baseline-vs-ceiling`; raw outputs (725 MB) stay in the local `.rag-eval/runs/`. More evidence does not help: the misses are judgement, not retrieval |

Comparisons against baseline B and between candidates are in [`comparisons/`](comparisons/).

## Decided without runs

Pipeline changes whose decision rule showed no evaluation could move, so no run directory was written.

| Change | Evaluation | Why no run | Record |
| --- | --- | --- | --- |
| `fix-evidence-less-experiences` (2026-12-11) | Parse coverage, live JD-fit | Parent planning only drops parents for experiences without evidence; every revision that could publish before freezes to the same plan hash | Experience README, "Evidence-less Experience Decision Record" |

