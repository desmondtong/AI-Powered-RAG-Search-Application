# Decision runs

Evaluation runs whose numbers decide a default. Each folder is a run directory written by the harness in `app/lib/ragQualityEvals/` (see its README, "Decision runs"). All data here is synthetic fixture data; runs over real documents are never committed.

| Run | Evaluation | Configuration | Result (median of 3) | Notes |
| --- | --- | --- | --- | --- |
| `20261201-1514-parse-coverage-baseline-b` | Parse coverage | Baseline B: prompt `experience-structured-extraction-v2`, schema v1, `gemini-3.5-flash-lite` (what `gemini-flash-lite-latest` resolved to on 2026-12-01), no thinking, no gap check | content recall 0.81, 17 content blocks missed, 18 unassigned; the long three-project file misses 5 to 13 | Commit `9aebac7` |
| `20261201-1519-live-baseline-b` | Live JD-fit | Baseline B corpus parsed and judged with `gemini-3.5-flash-lite`, JD-fit prompts v1 | Every metric at its best value except distractor precision 0.92 | The first corpus seed failed on `strong-match` (structured extraction repair produced no valid draft); one reseed succeeded. The current JD-fit fixtures are small enough to saturate, so parse coverage is the discriminating evaluation for this change. |
