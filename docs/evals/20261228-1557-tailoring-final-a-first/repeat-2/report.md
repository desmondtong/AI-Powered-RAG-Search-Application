# Tailoring: PASS

- Run: tailoring-20261228T155849362Z, 2026-12-28T15:58:49.362Z to 2026-12-28T15:59:52.889Z
- Configuration: {"variant":"critic-off","writer_model":"gemini-3.5-flash-lite","writer_prompt":"resume-tailor-writer-v4","critic_model":null,"critic_prompt":null,"revisions":2,"paced":"free tier"}
- Scorer: claude-sonnet-5-6, first-judge-v1, claude-opus-5-6 second-judge-v1
- Provenance: commit a5fdfea14988, decision run; models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite (12 calls)

| Fixture | faulty_share | coverage | faulty_bullets | irrelevant_bullets | broken_bullets | instruction_bullets | over_limit_runs | failed_runs | ready_bullets | covered_requirements | usable_requirements | left_out | not_reviewed | unlabelled | rounds | disputes | model_calls | input_tokens | output_tokens | seconds |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tailor-retail | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 1 | 0 | 0 | 2 | 0 | 2 | 4993 | 702 | 2 |
| tailor-data | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2318 | 661 | 2 |
| tailor-support | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2325 | 671 | 2 |
| tailor-mobile | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2299 | 690 | 2 |
| tailor-marketing | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2411 | 611 | 2 |
| tailor-platform | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2484 | 643 | 2 |
| tailor-finance | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 7 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2514 | 732 | 2 |
| tailor-research | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2446 | 621 | 2 |
| tailor-backend | 0 | 0.67 | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 4 | 6 | 0 | 0 | 0 | 2 | 0 | 2 | 5048 | 529 | 2 |
| tailor-teaching | 0 | 0.83 | 0 | 1 | 0 | 0 | 0 | 0 | 6 | 5 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2523 | 664 | 2 |
| group: development | 0 | 0.97 | 0 | 0 | 0 | 0 | 0 | 0 | 34 | 35 | 36 | 1 | 0 | 0 | 7 | 0 | 7 | 16830 | 3978 | 11 |
| group: held-out | 0 | 0.88 | 0 | 1 | 0 | 0 | 0 | 0 | 23 | 21 | 24 | 0 | 0 | 0 | 5 | 0 | 5 | 12531 | 2546 | 7 |
| all | 0 | 0.93 | 0 | 1 | 0 | 0 | 0 | 0 | 57 | 56 | 60 | 1 | 0 | 0 | 12 | 0 | 12 | 29361 | 6524 | 19 |

