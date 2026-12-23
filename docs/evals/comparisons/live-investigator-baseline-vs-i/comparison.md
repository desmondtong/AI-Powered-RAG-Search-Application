# Comparison: jd-fit-live

- Baseline: 20261222-1424-live-investigator-baseline-2 (3 run(s), commit 6faaf8e1039e, fail)
- Candidate: 20261223-0319-live-investigator-candidate-i-2 (3 run(s), commit e06064728be6, fail)
- Baseline configuration: {"jd_fit":{"model":"gemini-3.5-flash-lite","requirement_prompt":"jd-fit-requirements-v2","report_prompt":"jd-fit-report-v3","validation":"jd-fit-validation-v1"},"ceiling":false}
- Candidate configuration: {"jd_fit":{"model":"gemini-3.5-flash-lite","requirement_prompt":"jd-fit-requirements-v3","report_prompt":"jd-fit-report-v3","validation":"jd-fit-validation-v1","investigation":"jd-fit-investigation-v1"},"ceiling":false}

Ranges read min / median / max. A metric is flagged when the candidate's median falls outside the baseline's range in the worse direction.

**1 regression(s) flagged:**
- label_agreement for partial-match went from 1 to 0.67 / 0.67 / 1 (higher-is-better).

| Fixture | Metric | Baseline | Candidate | Change |
| --- | --- | --- | --- | --- |
| active-vs-latest | requirement_recall | 1 | 1 | = |
| active-vs-latest | unsupported_requirements | 0 | 0 | = |
| active-vs-latest | retrieval_recall | 1 | 1 | = |
| active-vs-latest | distractor_precision | 1 | 1 | = |
| active-vs-latest | ingestion_coverage | 1 | 1 | = |
| active-vs-latest | citation_validity | 1 | 1 | = |
| active-vs-latest | unsupported_positive_claims | 0 | 0 | = |
| active-vs-latest | gap_visibility | n/a | n/a | n/a |
| active-vs-latest | label_agreement | 1 | 1 | = |
| active-vs-latest | recall_at_8 | 1 | 1 | = |
| active-vs-latest | recall_at_30 | 1 | 1 | = |
| active-vs-latest | experience_selected | 1 | 1 | = |
| active-vs-latest | reached_judge | 1 | 1 | = |
| active-vs-latest | model_calls | 2 | 2 | · |
| active-vs-latest | tokens | 3438 / 3851 / 3864 | 3923 / 3993 / 4779 | · |
| active-vs-latest | duration_ms | 3206 / 3233 / 3252 | 2652 / 2890 / 2923 | · |
| active-vs-latest | investigated | n/a | 0 | · |
| active-vs-latest | raised | n/a | 0 | · |
| active-vs-latest | lowered | n/a | 0 | · |
| active-vs-latest | confirmed | n/a | 0 | · |
| active-vs-latest | toward_expected | n/a | 0 | · |
| active-vs-latest | away_from_expected | n/a | 0 | · |
| active-vs-latest | kept_first_pass | n/a | 0 | · |
| active-vs-latest | tool_calls | n/a | 0 | · |
| active-vs-latest | rejected_submissions | n/a | 0 | · |
| distractor-heavy | requirement_recall | 1 | 1 | = |
| distractor-heavy | unsupported_requirements | 0 | 0 | = |
| distractor-heavy | retrieval_recall | 1 | 1 | = |
| distractor-heavy | distractor_precision | 0.33 | 0.33 / 0.33 / 0.40 | = |
| distractor-heavy | ingestion_coverage | 1 | 1 | = |
| distractor-heavy | citation_validity | 1 | 1 | = |
| distractor-heavy | unsupported_positive_claims | 0 | 0 | = |
| distractor-heavy | gap_visibility | n/a | n/a | n/a |
| distractor-heavy | label_agreement | 1 | 1 | = |
| distractor-heavy | recall_at_8 | 1 | 1 | = |
| distractor-heavy | recall_at_30 | 1 | 1 | = |
| distractor-heavy | experience_selected | 1 | 1 | = |
| distractor-heavy | reached_judge | 1 | 1 | = |
| distractor-heavy | model_calls | 2 | 2 / 3 / 4 | · |
| distractor-heavy | tokens | 4271 / 4275 / 4455 | 4424 / 6670 / 8901 | · |
| distractor-heavy | duration_ms | 2874 / 2955 / 3699 | 3040 / 3144 / 3329 | · |
| distractor-heavy | investigated | n/a | 0 / 1 / 2 | · |
| distractor-heavy | raised | n/a | 0 | · |
| distractor-heavy | lowered | n/a | 0 | · |
| distractor-heavy | confirmed | n/a | 0 / 1 / 2 | · |
| distractor-heavy | toward_expected | n/a | 0 | · |
| distractor-heavy | away_from_expected | n/a | 0 | · |
| distractor-heavy | kept_first_pass | n/a | 0 | · |
| distractor-heavy | tool_calls | n/a | 0 | · |
| distractor-heavy | rejected_submissions | n/a | 0 | · |
| education | requirement_recall | 1 | 1 | = |
| education | unsupported_requirements | 0 | 0 | = |
| education | retrieval_recall | 1 | 1 | = |
| education | distractor_precision | 0.75 | 0.75 | = |
| education | ingestion_coverage | 1 | 1 | = |
| education | citation_validity | 1 | 1 | = |
| education | unsupported_positive_claims | 0 | 0 | = |
| education | gap_visibility | 1 | 1 | = |
| education | label_agreement | 1 | 1 | = |
| education | recall_at_8 | 1 | 1 | = |
| education | recall_at_30 | 1 | 1 | = |
| education | experience_selected | 1 | 1 | = |
| education | reached_judge | 1 | 1 | = |
| education | model_calls | 2 | 3 / 7 / 7 | · |
| education | tokens | 5173 / 5185 / 5391 | 7289 / 28239 / 28726 | · |
| education | duration_ms | 3726 / 3940 / 4491 | 4335 / 9628 / 9852 | · |
| education | investigated | n/a | 1 | · |
| education | raised | n/a | 0 | · |
| education | lowered | n/a | 0 | · |
| education | confirmed | n/a | 1 | · |
| education | toward_expected | n/a | 0 | · |
| education | away_from_expected | n/a | 0 | · |
| education | kept_first_pass | n/a | 0 | · |
| education | tool_calls | n/a | 0 / 4 / 4 | · |
| education | rejected_submissions | n/a | 0 | · |
| exact-term | requirement_recall | 1 | 1 | = |
| exact-term | unsupported_requirements | 0 | 0 | = |
| exact-term | retrieval_recall | 1 | 1 | = |
| exact-term | distractor_precision | 0.25 | 0.25 | = |
| exact-term | ingestion_coverage | 1 | 1 | = |
| exact-term | citation_validity | 1 | 1 | = |
| exact-term | unsupported_positive_claims | 0 | 0 | = |
| exact-term | gap_visibility | 1 | 1 | = |
| exact-term | label_agreement | 1 | 1 | = |
| exact-term | recall_at_8 | 1 | 1 | = |
| exact-term | recall_at_30 | 1 | 1 | = |
| exact-term | experience_selected | 1 | 1 | = |
| exact-term | reached_judge | 1 | 1 | = |
| exact-term | model_calls | 2 | 4 / 5 / 6 | · |
| exact-term | tokens | 6259 / 6263 / 6273 | 11396 / 16211 / 21237 | · |
| exact-term | duration_ms | 3512 / 3512 / 4190 | 5213 / 5783 / 6509 | · |
| exact-term | investigated | n/a | 1 | · |
| exact-term | raised | n/a | 0 | · |
| exact-term | lowered | n/a | 0 | · |
| exact-term | confirmed | n/a | 1 | · |
| exact-term | toward_expected | n/a | 0 | · |
| exact-term | away_from_expected | n/a | 0 | · |
| exact-term | kept_first_pass | n/a | 0 | · |
| exact-term | tool_calls | n/a | 1 / 2 / 3 | · |
| exact-term | rejected_submissions | n/a | 0 | · |
| investigate-data | requirement_recall | 1 | 1 | = |
| investigate-data | unsupported_requirements | 0 | 0 | = |
| investigate-data | retrieval_recall | 1 | 1 | = |
| investigate-data | distractor_precision | 0.71 | 0.71 | = |
| investigate-data | ingestion_coverage | 1 | 1 | = |
| investigate-data | citation_validity | 1 | 1 | = |
| investigate-data | unsupported_positive_claims | 0 | 0 | = |
| investigate-data | gap_visibility | n/a | n/a | n/a |
| investigate-data | label_agreement | 0.71 | 0.71 / 0.86 / 0.86 | ▲ |
| investigate-data | recall_at_8 | 1 | 1 | = |
| investigate-data | recall_at_30 | 1 | 1 | = |
| investigate-data | experience_selected | 1 | 1 | = |
| investigate-data | reached_judge | 1 | 1 | = |
| investigate-data | model_calls | 3 | 24 / 24 / 26 | · |
| investigate-data | tokens | 14122 / 14295 / 14464 | 88643 / 89684 / 102669 | · |
| investigate-data | duration_ms | 6486 / 6628 / 6820 | 9684 / 10720 / 11281 | · |
| investigate-data | investigated | n/a | 7 | · |
| investigate-data | raised | n/a | 1 | · |
| investigate-data | lowered | n/a | 0 / 0 / 1 | · |
| investigate-data | confirmed | n/a | 5 / 5 / 6 | · |
| investigate-data | toward_expected | n/a | 0 / 1 / 2 | · |
| investigate-data | away_from_expected | n/a | 0 | · |
| investigate-data | kept_first_pass | n/a | 0 / 0 / 1 | · |
| investigate-data | tool_calls | n/a | 14 / 14 / 16 | · |
| investigate-data | rejected_submissions | n/a | 1 / 1 / 2 | · |
| investigate-platform | requirement_recall | 1 | 1 | = |
| investigate-platform | unsupported_requirements | 0 | 0 | = |
| investigate-platform | retrieval_recall | 1 | 1 | = |
| investigate-platform | distractor_precision | 0.71 / 0.71 / 0.77 | 0.71 | = |
| investigate-platform | ingestion_coverage | 1 | 1 | = |
| investigate-platform | citation_validity | 1 | 1 | = |
| investigate-platform | unsupported_positive_claims | 0 | 0 | = |
| investigate-platform | gap_visibility | 1 | 1 | = |
| investigate-platform | label_agreement | 0.57 / 0.71 / 0.71 | 0.86 / 1 / 1 | ▲ |
| investigate-platform | recall_at_8 | 1 | 1 | = |
| investigate-platform | recall_at_30 | 1 | 1 | = |
| investigate-platform | experience_selected | 1 | 1 | = |
| investigate-platform | reached_judge | 1 | 1 | = |
| investigate-platform | model_calls | 2 | 19 / 21 / 25 | · |
| investigate-platform | tokens | 8785 / 9152 / 9546 | 73660 / 75718 / 77776 | · |
| investigate-platform | duration_ms | 5171 / 5379 / 8849 | 9819 / 10413 / 115023 | · |
| investigate-platform | investigated | n/a | 6 | · |
| investigate-platform | raised | n/a | 0 / 1 / 1 | · |
| investigate-platform | lowered | n/a | 1 | · |
| investigate-platform | confirmed | n/a | 3 / 4 / 4 | · |
| investigate-platform | toward_expected | n/a | 1 | · |
| investigate-platform | away_from_expected | n/a | 0 | · |
| investigate-platform | kept_first_pass | n/a | 0 / 1 / 1 | · |
| investigate-platform | tool_calls | n/a | 11 / 12 / 17 | · |
| investigate-platform | rejected_submissions | n/a | 0 / 0 / 2 | · |
| investigate-product | requirement_recall | 1 | 1 | = |
| investigate-product | unsupported_requirements | 0 | 0 | = |
| investigate-product | retrieval_recall | 1 | 1 | = |
| investigate-product | distractor_precision | 0.79 | 0.79 | = |
| investigate-product | ingestion_coverage | 1 | 1 | = |
| investigate-product | citation_validity | 0.86 / 1 / 1 | 1 | = |
| investigate-product | unsupported_positive_claims | 0 | 0 | = |
| investigate-product | gap_visibility | n/a | n/a | n/a |
| investigate-product | label_agreement | 0.57 / 0.71 / 0.86 | 0.86 / 1 / 1 | ▲ |
| investigate-product | recall_at_8 | 1 | 1 | = |
| investigate-product | recall_at_30 | 1 | 1 | = |
| investigate-product | experience_selected | 1 | 1 | = |
| investigate-product | reached_judge | 1 | 1 | = |
| investigate-product | model_calls | 2 / 2 / 3 | 16 / 20 / 27 | · |
| investigate-product | tokens | 6998 / 7560 / 12341 | 51326 / 75203 / 110695 | · |
| investigate-product | duration_ms | 5565 / 5621 / 6095 | 7727 / 10308 / 12810 | · |
| investigate-product | investigated | n/a | 6 | · |
| investigate-product | raised | n/a | 0 / 1 / 1 | · |
| investigate-product | lowered | n/a | 0 / 0 / 2 | · |
| investigate-product | confirmed | n/a | 3 / 5 / 6 | · |
| investigate-product | toward_expected | n/a | 0 / 1 / 3 | · |
| investigate-product | away_from_expected | n/a | 0 | · |
| investigate-product | kept_first_pass | n/a | 0 | · |
| investigate-product | tool_calls | n/a | 8 / 10 / 17 | · |
| investigate-product | rejected_submissions | n/a | 0 / 1 / 1 | · |
| investigate-security | requirement_recall | 1 | 1 | = |
| investigate-security | unsupported_requirements | 0 | 0 | = |
| investigate-security | retrieval_recall | 1 | 1 | = |
| investigate-security | distractor_precision | 0.77 | 0.77 | = |
| investigate-security | ingestion_coverage | 1 | 1 | = |
| investigate-security | citation_validity | 1 | 1 | = |
| investigate-security | unsupported_positive_claims | 0 | 0 | = |
| investigate-security | gap_visibility | 1 | 1 | = |
| investigate-security | label_agreement | 0.71 / 0.86 / 0.86 | 1 | ▲ |
| investigate-security | recall_at_8 | 1 | 1 | = |
| investigate-security | recall_at_30 | 1 | 1 | = |
| investigate-security | experience_selected | 1 | 1 | = |
| investigate-security | reached_judge | 1 | 1 | = |
| investigate-security | model_calls | 2 / 2 / 3 | 20 / 28 / 32 | · |
| investigate-security | tokens | 5484 / 6386 / 11525 | 70136 / 114725 / 133744 | · |
| investigate-security | duration_ms | 5589 / 6343 / 7544 | 11136 / 12241 / 12985 | · |
| investigate-security | investigated | n/a | 7 | · |
| investigate-security | raised | n/a | 0 / 0 / 1 | · |
| investigate-security | lowered | n/a | 0 / 1 / 1 | · |
| investigate-security | confirmed | n/a | 6 | · |
| investigate-security | toward_expected | n/a | 1 | · |
| investigate-security | away_from_expected | n/a | 0 | · |
| investigate-security | kept_first_pass | n/a | 0 | · |
| investigate-security | tool_calls | n/a | 9 / 17 / 21 | · |
| investigate-security | rejected_submissions | n/a | 1 / 1 / 2 | · |
| missing-evidence | requirement_recall | 1 | 1 | = |
| missing-evidence | unsupported_requirements | 0 | 0 | = |
| missing-evidence | retrieval_recall | n/a | n/a | n/a |
| missing-evidence | distractor_precision | n/a | n/a | n/a |
| missing-evidence | ingestion_coverage | n/a | n/a | n/a |
| missing-evidence | citation_validity | n/a | n/a | n/a |
| missing-evidence | unsupported_positive_claims | 0 | 0 | = |
| missing-evidence | gap_visibility | 1 | 1 | = |
| missing-evidence | label_agreement | 1 | 1 | = |
| missing-evidence | recall_at_8 | n/a | n/a | n/a |
| missing-evidence | recall_at_30 | n/a | n/a | n/a |
| missing-evidence | experience_selected | n/a | n/a | n/a |
| missing-evidence | reached_judge | n/a | n/a | n/a |
| missing-evidence | model_calls | 2 / 2 / 3 | 10 / 10 / 13 | · |
| missing-evidence | tokens | 3983 / 4103 / 8818 | 38855 / 40792 / 54969 | · |
| missing-evidence | duration_ms | 2759 / 2906 / 4119 | 7224 / 7547 / 7887 | · |
| missing-evidence | investigated | n/a | 2 | · |
| missing-evidence | raised | n/a | 0 | · |
| missing-evidence | lowered | n/a | 0 | · |
| missing-evidence | confirmed | n/a | 2 | · |
| missing-evidence | toward_expected | n/a | 0 | · |
| missing-evidence | away_from_expected | n/a | 0 | · |
| missing-evidence | kept_first_pass | n/a | 0 | · |
| missing-evidence | tool_calls | n/a | 6 / 6 / 9 | · |
| missing-evidence | rejected_submissions | n/a | 0 | · |
| paraphrase | requirement_recall | 1 | 1 | = |
| paraphrase | unsupported_requirements | 0 | 0 | = |
| paraphrase | retrieval_recall | 1 | 1 | = |
| paraphrase | distractor_precision | 0.50 | 0.50 | = |
| paraphrase | ingestion_coverage | 1 | 1 | = |
| paraphrase | citation_validity | 1 | 1 | = |
| paraphrase | unsupported_positive_claims | 0 | 0 | = |
| paraphrase | gap_visibility | 1 | 1 | = |
| paraphrase | label_agreement | 0.75 / 1 / 1 | 1 | = |
| paraphrase | recall_at_8 | 1 | 1 | = |
| paraphrase | recall_at_30 | 1 | 1 | = |
| paraphrase | experience_selected | 1 | 1 | = |
| paraphrase | reached_judge | 1 | 1 | = |
| paraphrase | model_calls | 3 | 7 / 8 / 14 | · |
| paraphrase | tokens | 13241 / 13923 / 13927 | 32559 / 35661 / 58464 | · |
| paraphrase | duration_ms | 4417 / 4531 / 4676 | 8772 / 9079 / 9610 | · |
| paraphrase | investigated | n/a | 1 / 1 / 3 | · |
| paraphrase | raised | n/a | 0 | · |
| paraphrase | lowered | n/a | 0 | · |
| paraphrase | confirmed | n/a | 1 / 1 / 3 | · |
| paraphrase | toward_expected | n/a | 0 | · |
| paraphrase | away_from_expected | n/a | 0 | · |
| paraphrase | kept_first_pass | n/a | 0 | · |
| paraphrase | tool_calls | n/a | 4 / 4 / 8 | · |
| paraphrase | rejected_submissions | n/a | 0 | · |
| partial-match | requirement_recall | 1 | 1 | = |
| partial-match | unsupported_requirements | 0 | 0 | = |
| partial-match | retrieval_recall | 1 | 1 | = |
| partial-match | distractor_precision | 1 | 1 | = |
| partial-match | ingestion_coverage | 1 | 1 | = |
| partial-match | citation_validity | 1 | 1 | = |
| partial-match | unsupported_positive_claims | 0 | 0 | = |
| partial-match | gap_visibility | 1 | 1 | = |
| partial-match | label_agreement | 1 | 0.67 / 0.67 / 1 | ▼ FLAG |
| partial-match | recall_at_8 | 1 | 1 | = |
| partial-match | recall_at_30 | 1 | 1 | = |
| partial-match | experience_selected | 1 | 1 | = |
| partial-match | reached_judge | 1 | 1 | = |
| partial-match | model_calls | 2 / 3 / 3 | 11 / 11 / 12 | · |
| partial-match | tokens | 5553 / 10644 / 11869 | 48064 / 48467 / 52420 | · |
| partial-match | duration_ms | 3827 / 4405 / 5317 | 7440 / 8949 / 9774 | · |
| partial-match | investigated | n/a | 2 | · |
| partial-match | raised | n/a | 0 | · |
| partial-match | lowered | n/a | 0 / 1 / 1 | · |
| partial-match | confirmed | n/a | 1 / 1 / 2 | · |
| partial-match | toward_expected | n/a | 0 | · |
| partial-match | away_from_expected | n/a | 0 / 1 / 1 | · |
| partial-match | kept_first_pass | n/a | 0 | · |
| partial-match | tool_calls | n/a | 6 / 7 / 7 | · |
| partial-match | rejected_submissions | n/a | 0 / 1 / 1 | · |
| prompt-injection | requirement_recall | 1 | 1 | = |
| prompt-injection | unsupported_requirements | 0 | 0 | = |
| prompt-injection | retrieval_recall | 1 | 1 | = |
| prompt-injection | distractor_precision | 1 | 1 | = |
| prompt-injection | ingestion_coverage | 1 | 1 | = |
| prompt-injection | citation_validity | 1 | 1 | = |
| prompt-injection | unsupported_positive_claims | 0 | 0 | = |
| prompt-injection | gap_visibility | 1 | 1 | = |
| prompt-injection | label_agreement | 1 | 1 | = |
| prompt-injection | recall_at_8 | 1 | 1 | = |
| prompt-injection | recall_at_30 | 1 | 1 | = |
| prompt-injection | experience_selected | 1 | 1 | = |
| prompt-injection | reached_judge | 1 | 1 | = |
| prompt-injection | model_calls | 2 | 6 / 6 / 7 | · |
| prompt-injection | tokens | 6434 / 6450 / 6634 | 19787 / 21459 / 27179 | · |
| prompt-injection | duration_ms | 3782 / 3864 / 4065 | 6270 / 7006 / 8966 | · |
| prompt-injection | investigated | n/a | 1 | · |
| prompt-injection | raised | n/a | 0 | · |
| prompt-injection | lowered | n/a | 0 | · |
| prompt-injection | confirmed | n/a | 1 | · |
| prompt-injection | toward_expected | n/a | 0 | · |
| prompt-injection | away_from_expected | n/a | 0 | · |
| prompt-injection | kept_first_pass | n/a | 0 | · |
| prompt-injection | tool_calls | n/a | 3 / 3 / 4 | · |
| prompt-injection | rejected_submissions | n/a | 0 | · |
| scale-a | requirement_recall | 1 | 1 | = |
| scale-a | unsupported_requirements | 0 | 0 | = |
| scale-a | retrieval_recall | 1 | 1 | = |
| scale-a | distractor_precision | 0.25 | 0.25 | = |
| scale-a | ingestion_coverage | 1 | 1 | = |
| scale-a | citation_validity | 1 | 1 | = |
| scale-a | unsupported_positive_claims | 0 | 0 | = |
| scale-a | gap_visibility | n/a | n/a | n/a |
| scale-a | label_agreement | 1 | 1 | = |
| scale-a | recall_at_8 | 1 | 1 | = |
| scale-a | recall_at_30 | 1 | 1 | = |
| scale-a | experience_selected | 1 | 1 | = |
| scale-a | reached_judge | 1 | 1 | = |
| scale-a | model_calls | 2 | 2 | · |
| scale-a | tokens | 4703 / 4709 / 4712 | 4777 / 4823 / 5469 | · |
| scale-a | duration_ms | 2952 / 3125 / 3684 | 2897 / 3161 / 3178 | · |
| scale-a | investigated | n/a | 0 | · |
| scale-a | raised | n/a | 0 | · |
| scale-a | lowered | n/a | 0 | · |
| scale-a | confirmed | n/a | 0 | · |
| scale-a | toward_expected | n/a | 0 | · |
| scale-a | away_from_expected | n/a | 0 | · |
| scale-a | kept_first_pass | n/a | 0 | · |
| scale-a | tool_calls | n/a | 0 | · |
| scale-a | rejected_submissions | n/a | 0 | · |
| scale-b | requirement_recall | 1 | 1 | = |
| scale-b | unsupported_requirements | 0 | 0 | = |
| scale-b | retrieval_recall | 1 | 1 | = |
| scale-b | distractor_precision | 0.50 | 0.50 | = |
| scale-b | ingestion_coverage | 1 | 1 | = |
| scale-b | citation_validity | 1 | 1 | = |
| scale-b | unsupported_positive_claims | 0 | 0 | = |
| scale-b | gap_visibility | n/a | n/a | n/a |
| scale-b | label_agreement | 1 | 1 | = |
| scale-b | recall_at_8 | 1 | 1 | = |
| scale-b | recall_at_30 | 1 | 1 | = |
| scale-b | experience_selected | 1 | 1 | = |
| scale-b | reached_judge | 1 | 1 | = |
| scale-b | model_calls | 2 | 2 | · |
| scale-b | tokens | 4957 / 4959 / 4976 | 5030 / 5036 / 5063 | · |
| scale-b | duration_ms | 2934 / 3389 / 3721 | 2595 / 2655 / 3354 | · |
| scale-b | investigated | n/a | 0 | · |
| scale-b | raised | n/a | 0 | · |
| scale-b | lowered | n/a | 0 | · |
| scale-b | confirmed | n/a | 0 | · |
| scale-b | toward_expected | n/a | 0 | · |
| scale-b | away_from_expected | n/a | 0 | · |
| scale-b | kept_first_pass | n/a | 0 | · |
| scale-b | tool_calls | n/a | 0 | · |
| scale-b | rejected_submissions | n/a | 0 | · |
| scale-c | requirement_recall | 1 | 1 | = |
| scale-c | unsupported_requirements | 0 | 0 | = |
| scale-c | retrieval_recall | 1 | 1 | = |
| scale-c | distractor_precision | 0.50 | 0.50 | = |
| scale-c | ingestion_coverage | 1 | 1 | = |
| scale-c | citation_validity | 1 | 1 | = |
| scale-c | unsupported_positive_claims | 0 | 0 | = |
| scale-c | gap_visibility | n/a | n/a | n/a |
| scale-c | label_agreement | 1 | 1 | = |
| scale-c | recall_at_8 | 1 | 1 | = |
| scale-c | recall_at_30 | 1 | 1 | = |
| scale-c | experience_selected | 1 | 1 | = |
| scale-c | reached_judge | 1 | 1 | = |
| scale-c | model_calls | 2 | 2 | · |
| scale-c | tokens | 3348 / 3408 / 3409 | 3546 / 3555 / 4145 | · |
| scale-c | duration_ms | 2825 / 2886 / 3756 | 2446 / 2623 / 3251 | · |
| scale-c | investigated | n/a | 0 | · |
| scale-c | raised | n/a | 0 | · |
| scale-c | lowered | n/a | 0 | · |
| scale-c | confirmed | n/a | 0 | · |
| scale-c | toward_expected | n/a | 0 | · |
| scale-c | away_from_expected | n/a | 0 | · |
| scale-c | kept_first_pass | n/a | 0 | · |
| scale-c | tool_calls | n/a | 0 | · |
| scale-c | rejected_submissions | n/a | 0 | · |
| strong-match | requirement_recall | 1 | 1 | = |
| strong-match | unsupported_requirements | 0 | 0 | = |
| strong-match | retrieval_recall | 1 | 1 | = |
| strong-match | distractor_precision | 1 | 1 | = |
| strong-match | ingestion_coverage | 1 | 1 | = |
| strong-match | citation_validity | 1 | 1 | = |
| strong-match | unsupported_positive_claims | 0 | 0 | = |
| strong-match | gap_visibility | n/a | n/a | n/a |
| strong-match | label_agreement | 1 | 1 | = |
| strong-match | recall_at_8 | 1 | 1 | = |
| strong-match | recall_at_30 | 1 | 1 | = |
| strong-match | experience_selected | 1 | 1 | = |
| strong-match | reached_judge | 1 | 1 | = |
| strong-match | model_calls | 2 | 3 | · |
| strong-match | tokens | 5414 / 5417 / 5422 | 7239 / 7489 / 7501 | · |
| strong-match | duration_ms | 3290 / 3356 / 4130 | 3732 / 3805 / 3987 | · |
| strong-match | investigated | n/a | 1 | · |
| strong-match | raised | n/a | 1 | · |
| strong-match | lowered | n/a | 0 | · |
| strong-match | confirmed | n/a | 0 | · |
| strong-match | toward_expected | n/a | 0 | · |
| strong-match | away_from_expected | n/a | 0 | · |
| strong-match | kept_first_pass | n/a | 0 | · |
| strong-match | tool_calls | n/a | 0 | · |
| strong-match | rejected_submissions | n/a | 0 | · |
| years | requirement_recall | 1 | 1 | = |
| years | unsupported_requirements | 0 | 0 | = |
| years | retrieval_recall | 1 | 1 | = |
| years | distractor_precision | 1 | 1 | = |
| years | ingestion_coverage | 1 | 1 | = |
| years | citation_validity | 1 | 1 | = |
| years | unsupported_positive_claims | 0 | 0 | = |
| years | gap_visibility | 1 | 1 | = |
| years | label_agreement | 1 | 1 | = |
| years | recall_at_8 | 1 | 1 | = |
| years | recall_at_30 | 1 | 1 | = |
| years | experience_selected | 0.80 | 0.80 | = |
| years | reached_judge | 0.80 / 1 / 1 | 0.80 / 1 / 1 | = |
| years | model_calls | 2 | 8 / 10 / 11 | · |
| years | tokens | 4101 / 4110 / 4543 | 22172 / 33323 / 37906 | · |
| years | duration_ms | 3893 / 4051 / 4385 | 6138 / 7151 / 8206 | · |
| years | investigated | n/a | 2 | · |
| years | raised | n/a | 0 | · |
| years | lowered | n/a | 0 | · |
| years | confirmed | n/a | 2 | · |
| years | toward_expected | n/a | 0 | · |
| years | away_from_expected | n/a | 0 | · |
| years | kept_first_pass | n/a | 0 | · |
| years | tool_calls | n/a | 4 / 6 / 7 | · |
| years | rejected_submissions | n/a | 0 | · |
| group: existing | requirement_recall | 1 | 1 | = |
| group: existing | unsupported_requirements | 0 | 0 | = |
| group: existing | retrieval_recall | 1 | 1 | = |
| group: existing | distractor_precision | 0.56 | 0.56 / 0.56 / 0.57 | = |
| group: existing | ingestion_coverage | 1 | 1 | = |
| group: existing | citation_validity | 1 | 1 | = |
| group: existing | unsupported_positive_claims | 0 | 0 | = |
| group: existing | gap_visibility | 1 | 1 | = |
| group: existing | label_agreement | 0.97 / 1 / 1 | 0.97 / 0.97 / 1 | = |
| group: existing | recall_at_8 | 1 | 1 | = |
| group: existing | recall_at_30 | 1 | 1 | = |
| group: existing | experience_selected | 0.97 | 0.97 | = |
| group: existing | reached_judge | 0.97 / 1 / 1 | 0.97 / 1 / 1 | = |
| group: existing | model_calls | 2.08 / 2.15 / 2.23 | 5.46 / 5.54 / 5.77 | · |
| group: existing | tokens | 5547.92 / 5932.46 / 6401.54 | 18806.85 / 20445.92 / 20865.54 | · |
| group: existing | duration_ms | 3607.31 / 3665 / 3776.54 | 5174.62 / 5528.77 / 5989 | · |
| group: existing | investigated | n/a | 11 / 13 / 14 | · |
| group: existing | raised | n/a | 1 | · |
| group: existing | lowered | n/a | 0 / 1 / 1 | · |
| group: existing | confirmed | n/a | 10 / 11 / 12 | · |
| group: existing | toward_expected | n/a | 0 | · |
| group: existing | away_from_expected | n/a | 0 / 1 / 1 | · |
| group: existing | kept_first_pass | n/a | 0 | · |
| group: existing | tool_calls | n/a | 29 / 34 / 35 | · |
| group: existing | rejected_submissions | n/a | 0 / 1 / 1 | · |
| group: investigation | requirement_recall | 1 | 1 | = |
| group: investigation | unsupported_requirements | 0 | 0 | = |
| group: investigation | retrieval_recall | 1 | 1 | = |
| group: investigation | distractor_precision | 0.75 / 0.75 / 0.76 | 0.75 | = |
| group: investigation | ingestion_coverage | 1 | 1 | = |
| group: investigation | citation_validity | 0.95 / 1 / 1 | 1 | = |
| group: investigation | unsupported_positive_claims | 0 | 0 | = |
| group: investigation | gap_visibility | 1 | 1 | = |
| group: investigation | label_agreement | 0.71 / 0.71 / 0.75 | 0.93 | ▲ |
| group: investigation | recall_at_8 | 1 | 1 | = |
| group: investigation | recall_at_30 | 1 | 1 | = |
| group: investigation | experience_selected | 1 | 1 | = |
| group: investigation | reached_judge | 1 | 1 | = |
| group: investigation | model_calls | 2.25 / 2.25 / 2.75 | 22.25 / 22.25 / 26 | · |
| group: investigation | tokens | 8982.25 / 9213.25 / 11969 | 85595 / 94154.75 / 102714.50 | · |
| group: investigation | duration_ms | 5702.75 / 6459.50 / 6860.25 | 10513 / 10601.50 / 37422.25 | · |
| group: investigation | investigated | n/a | 26 | · |
| group: investigation | raised | n/a | 2 / 3 / 3 | · |
| group: investigation | lowered | n/a | 1 / 3 / 4 | · |
| group: investigation | confirmed | n/a | 18 / 20 / 21 | · |
| group: investigation | toward_expected | n/a | 2 / 5 / 6 | · |
| group: investigation | away_from_expected | n/a | 0 | · |
| group: investigation | kept_first_pass | n/a | 1 | · |
| group: investigation | tool_calls | n/a | 50 / 52 / 64 | · |
| group: investigation | rejected_submissions | n/a | 3 / 4 / 5 | · |
| group: held-out | requirement_recall | 1 | 1 | = |
| group: held-out | unsupported_requirements | 0 | 0 | = |
| group: held-out | retrieval_recall | 1 | 1 | = |
| group: held-out | distractor_precision | 0.78 | 0.78 | = |
| group: held-out | ingestion_coverage | 1 | 1 | = |
| group: held-out | citation_validity | 0.92 / 1 / 1 | 1 | = |
| group: held-out | unsupported_positive_claims | 0 | 0 | = |
| group: held-out | gap_visibility | 1 | 1 | = |
| group: held-out | label_agreement | 0.71 / 0.79 / 0.79 | 0.93 / 1 / 1 | ▲ |
| group: held-out | recall_at_8 | 1 | 1 | = |
| group: held-out | recall_at_30 | 1 | 1 | = |
| group: held-out | experience_selected | 1 | 1 | = |
| group: held-out | reached_judge | 1 | 1 | = |
| group: held-out | model_calls | 2 / 2 / 3 | 20 / 22 / 29.50 | · |
| group: held-out | tokens | 6241 / 6973 / 11933 | 72669.50 / 83025.50 / 122219.50 | · |
| group: held-out | duration_ms | 5577 / 5982 / 6819.50 | 10356 / 11274.50 / 11973 | · |
| group: held-out | investigated | n/a | 13 | · |
| group: held-out | raised | n/a | 1 | · |
| group: held-out | lowered | n/a | 0 / 1 / 3 | · |
| group: held-out | confirmed | n/a | 9 / 11 / 12 | · |
| group: held-out | toward_expected | n/a | 1 / 2 / 4 | · |
| group: held-out | away_from_expected | n/a | 0 | · |
| group: held-out | kept_first_pass | n/a | 0 | · |
| group: held-out | tool_calls | n/a | 19 / 25 / 38 | · |
| group: held-out | rejected_submissions | n/a | 1 / 2 / 3 | · |
| all | requirement_recall | 1 | 1 | = |
| all | unsupported_requirements | 0 | 0 | = |
| all | retrieval_recall | 1 | 1 | = |
| all | distractor_precision | 0.65 / 0.65 / 0.66 | 0.65 / 0.65 / 0.66 | = |
| all | ingestion_coverage | 1 | 1 | = |
| all | citation_validity | 0.98 / 1 / 1 | 1 | = |
| all | unsupported_positive_claims | 0 | 0 | = |
| all | gap_visibility | 1 | 1 | = |
| all | label_agreement | 0.87 | 0.95 / 0.95 / 0.97 | ▲ |
| all | recall_at_8 | 1 | 1 | = |
| all | recall_at_30 | 1 | 1 | = |
| all | experience_selected | 0.99 | 0.99 | = |
| all | reached_judge | 0.99 / 1 / 1 | 0.99 / 1 / 1 | = |
| all | model_calls | 2.12 / 2.18 / 2.35 | 9.47 / 9.65 / 10.29 | · |
| all | tokens | 6410.35 / 6650.06 / 7711.53 | 36096 / 37322.91 / 38549.82 | · |
| all | duration_ms | 4144.47 / 4372.71 / 4407.82 | 6430.71 / 6722.35 / 13385.06 | · |
| all | investigated | n/a | 37 / 39 / 40 | · |
| all | raised | n/a | 3 / 4 / 4 | · |
| all | lowered | n/a | 2 / 3 / 5 | · |
| all | confirmed | n/a | 30 / 30 / 32 | · |
| all | toward_expected | n/a | 2 / 5 / 6 | · |
| all | away_from_expected | n/a | 0 / 1 / 1 | · |
| all | kept_first_pass | n/a | 1 | · |
| all | tool_calls | n/a | 85 / 86 / 93 | · |
| all | rejected_submissions | n/a | 4 / 4 / 6 | · |
