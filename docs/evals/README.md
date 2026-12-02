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

Comparisons against baseline B and between candidates are in [`comparisons/`](comparisons/).

