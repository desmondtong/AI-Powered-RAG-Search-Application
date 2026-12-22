# Comparison: jd-fit-live

- Baseline: 20261222-1424-live-investigator-baseline-2 (3 run(s), commit 6faaf8e1039e, fail)
- Candidate: 20261222-1431-live-investigator-ceiling-2 (3 run(s), commit 6faaf8e1039e, fail)
- Baseline configuration: {"jd_fit":{"model":"gemini-3.5-flash-lite","requirement_prompt":"jd-fit-requirements-v2","report_prompt":"jd-fit-report-v3","validation":"jd-fit-validation-v1"},"ceiling":false}
- Candidate configuration: {"jd_fit":{"model":"gemini-3.5-flash-lite","requirement_prompt":"jd-fit-requirements-v2","report_prompt":"jd-fit-report-v3","validation":"jd-fit-validation-v1"},"ceiling":true}

Ranges read min / median / max. A metric is flagged when the candidate's median falls outside the baseline's range in the worse direction.

**27 regression(s) flagged:**
- recall_at_8 for education went from 1 to 0.33 (higher-is-better).
- recall_at_8 for exact-term went from 1 to 0 (higher-is-better).
- label_agreement for investigate-data went from 0.71 to 0.43 / 0.57 / 1 (higher-is-better).
- recall_at_8 for investigate-data went from 1 to 0 (higher-is-better).
- recall_at_8 for investigate-platform went from 1 to 0 (higher-is-better).
- recall_at_8 for investigate-product went from 1 to 0 (higher-is-better).
- label_agreement for investigate-security went from 0.71 / 0.86 / 0.86 to 0.29 / 0.29 / 0.57 (higher-is-better).
- recall_at_8 for investigate-security went from 1 to 0 (higher-is-better).
- recall_at_8 for paraphrase went from 1 to 0 (higher-is-better).
- recall_at_8 for partial-match went from 1 to 0 (higher-is-better).
- recall_at_8 for prompt-injection went from 1 to 0 (higher-is-better).
- recall_at_8 for scale-a went from 1 to 0 (higher-is-better).
- distractor_precision for scale-b went from 0.50 to 0.25 (higher-is-better).
- recall_at_8 for scale-b went from 1 to 0 (higher-is-better).
- distractor_precision for scale-c went from 0.50 to 0.25 (higher-is-better).
- recall_at_8 for scale-c went from 1 to 0 (higher-is-better).
- recall_at_8 for strong-match went from 1 to 0 (higher-is-better).
- recall_at_8 for years went from 1 to 0 (higher-is-better).
- distractor_precision for group: existing went from 0.56 to 0.48 (higher-is-better).
- recall_at_8 for group: existing went from 1 to 0.17 (higher-is-better).
- label_agreement for group: investigation went from 0.71 / 0.71 / 0.75 to 0.50 / 0.54 / 0.79 (higher-is-better).
- recall_at_8 for group: investigation went from 1 to 0 (higher-is-better).
- label_agreement for group: held-out went from 0.71 / 0.79 / 0.79 to 0.43 / 0.43 / 0.64 (higher-is-better).
- recall_at_8 for group: held-out went from 1 to 0 (higher-is-better).
- distractor_precision for all went from 0.65 / 0.65 / 0.66 to 0.60 (higher-is-better).
- label_agreement for all went from 0.87 to 0.77 / 0.79 / 0.90 (higher-is-better).
- recall_at_8 for all went from 1 to 0.07 (higher-is-better).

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
| active-vs-latest | tokens | 3438 / 3851 / 3864 | 36258 / 36265 / 36266 | · |
| active-vs-latest | duration_ms | 3206 / 3233 / 3252 | 14973 / 15514 / 16314 | · |
| distractor-heavy | requirement_recall | 1 | 1 | = |
| distractor-heavy | unsupported_requirements | 0 | 0 | = |
| distractor-heavy | retrieval_recall | 1 | 1 | = |
| distractor-heavy | distractor_precision | 0.33 | 0.33 | = |
| distractor-heavy | ingestion_coverage | 1 | 1 | = |
| distractor-heavy | citation_validity | 1 | 1 | = |
| distractor-heavy | unsupported_positive_claims | 0 | 0 | = |
| distractor-heavy | gap_visibility | n/a | n/a | n/a |
| distractor-heavy | label_agreement | 1 | 1 | = |
| distractor-heavy | recall_at_8 | 1 | 1 | = |
| distractor-heavy | recall_at_30 | 1 | 1 | = |
| distractor-heavy | experience_selected | 1 | 1 | = |
| distractor-heavy | reached_judge | 1 | 1 | = |
| distractor-heavy | model_calls | 2 | 2 | · |
| distractor-heavy | tokens | 4271 / 4275 / 4455 | 36188 / 36239 / 36245 | · |
| distractor-heavy | duration_ms | 2874 / 2955 / 3699 | 3176 / 3232 / 3502 | · |
| education | requirement_recall | 1 | 1 | = |
| education | unsupported_requirements | 0 | 0 | = |
| education | retrieval_recall | 1 | 1 | = |
| education | distractor_precision | 0.75 | 0.75 | = |
| education | ingestion_coverage | 1 | 1 | = |
| education | citation_validity | 1 | 1 | = |
| education | unsupported_positive_claims | 0 | 0 | = |
| education | gap_visibility | 1 | 1 | = |
| education | label_agreement | 1 | 1 | = |
| education | recall_at_8 | 1 | 0.33 | ▼ FLAG |
| education | recall_at_30 | 1 | 1 | = |
| education | experience_selected | 1 | 1 | = |
| education | reached_judge | 1 | 1 | = |
| education | model_calls | 2 | 2 | · |
| education | tokens | 5173 / 5185 / 5391 | 38301 / 38320 / 38330 | · |
| education | duration_ms | 3726 / 3940 / 4491 | 3955 / 4157 / 4823 | · |
| exact-term | requirement_recall | 1 | 1 | = |
| exact-term | unsupported_requirements | 0 | 0 | = |
| exact-term | retrieval_recall | 1 | 1 | = |
| exact-term | distractor_precision | 0.25 | 0.25 | = |
| exact-term | ingestion_coverage | 1 | 1 | = |
| exact-term | citation_validity | 1 | 1 | = |
| exact-term | unsupported_positive_claims | 0 | 0 | = |
| exact-term | gap_visibility | 1 | 1 | = |
| exact-term | label_agreement | 1 | 1 | = |
| exact-term | recall_at_8 | 1 | 0 | ▼ FLAG |
| exact-term | recall_at_30 | 1 | 1 | = |
| exact-term | experience_selected | 1 | 1 | = |
| exact-term | reached_judge | 1 | 1 | = |
| exact-term | model_calls | 2 | 2 | · |
| exact-term | tokens | 6259 / 6263 / 6273 | 38085 / 38088 / 38094 | · |
| exact-term | duration_ms | 3512 / 3512 / 4190 | 3100 / 3503 / 4026 | · |
| investigate-data | requirement_recall | 1 | 1 | = |
| investigate-data | unsupported_requirements | 0 | 0 | = |
| investigate-data | retrieval_recall | 1 | 1 | = |
| investigate-data | distractor_precision | 0.71 | 0.71 | = |
| investigate-data | ingestion_coverage | 1 | 1 | = |
| investigate-data | citation_validity | 1 | 1 | = |
| investigate-data | unsupported_positive_claims | 0 | 0 | = |
| investigate-data | gap_visibility | n/a | n/a | n/a |
| investigate-data | label_agreement | 0.71 | 0.43 / 0.57 / 1 | ▼ FLAG |
| investigate-data | recall_at_8 | 1 | 0 | ▼ FLAG |
| investigate-data | recall_at_30 | 1 | 1 | = |
| investigate-data | experience_selected | 1 | 1 | = |
| investigate-data | reached_judge | 1 | 1 | = |
| investigate-data | model_calls | 3 | 2 / 2 / 3 | · |
| investigate-data | tokens | 14122 / 14295 / 14464 | 45611 / 45611 / 90622 | · |
| investigate-data | duration_ms | 6486 / 6628 / 6820 | 4741 / 4758 / 7411 | · |
| investigate-platform | requirement_recall | 1 | 1 | = |
| investigate-platform | unsupported_requirements | 0 | 0 | = |
| investigate-platform | retrieval_recall | 1 | 1 | = |
| investigate-platform | distractor_precision | 0.71 / 0.71 / 0.77 | 0.71 | = |
| investigate-platform | ingestion_coverage | 1 | 1 | = |
| investigate-platform | citation_validity | 1 | 1 | = |
| investigate-platform | unsupported_positive_claims | 0 | 0 | = |
| investigate-platform | gap_visibility | 1 | 1 | = |
| investigate-platform | label_agreement | 0.57 / 0.71 / 0.71 | 0.71 / 0.71 / 0.86 | = |
| investigate-platform | recall_at_8 | 1 | 0 | ▼ FLAG |
| investigate-platform | recall_at_30 | 1 | 1 | = |
| investigate-platform | experience_selected | 1 | 1 | = |
| investigate-platform | reached_judge | 1 | 1 | = |
| investigate-platform | model_calls | 2 | 2 / 3 / 3 | · |
| investigate-platform | tokens | 8785 / 9152 / 9546 | 45469 / 90619 / 90776 | · |
| investigate-platform | duration_ms | 5171 / 5379 / 8849 | 4465 / 6451 / 6863 | · |
| investigate-product | requirement_recall | 1 | 1 | = |
| investigate-product | unsupported_requirements | 0 | 0 | = |
| investigate-product | retrieval_recall | 1 | 1 | = |
| investigate-product | distractor_precision | 0.79 | 0.79 | = |
| investigate-product | ingestion_coverage | 1 | 1 | = |
| investigate-product | citation_validity | 0.86 / 1 / 1 | 1 | = |
| investigate-product | unsupported_positive_claims | 0 | 0 | = |
| investigate-product | gap_visibility | n/a | n/a | n/a |
| investigate-product | label_agreement | 0.57 / 0.71 / 0.86 | 0.57 / 0.57 / 0.71 | = |
| investigate-product | recall_at_8 | 1 | 0 | ▼ FLAG |
| investigate-product | recall_at_30 | 1 | 1 | = |
| investigate-product | experience_selected | 1 | 1 | = |
| investigate-product | reached_judge | 1 | 1 | = |
| investigate-product | model_calls | 2 / 2 / 3 | 2 / 3 / 3 | · |
| investigate-product | tokens | 6998 / 7560 / 12341 | 45524 / 90371 / 90512 | · |
| investigate-product | duration_ms | 5565 / 5621 / 6095 | 4555 / 6561 / 7318 | · |
| investigate-security | requirement_recall | 1 | 1 | = |
| investigate-security | unsupported_requirements | 0 | 0 | = |
| investigate-security | retrieval_recall | 1 | 1 | = |
| investigate-security | distractor_precision | 0.77 | 0.77 | = |
| investigate-security | ingestion_coverage | 1 | 1 | = |
| investigate-security | citation_validity | 1 | 1 | = |
| investigate-security | unsupported_positive_claims | 0 | 0 | = |
| investigate-security | gap_visibility | 1 | 1 | = |
| investigate-security | label_agreement | 0.71 / 0.86 / 0.86 | 0.29 / 0.29 / 0.57 | ▼ FLAG |
| investigate-security | recall_at_8 | 1 | 0 | ▼ FLAG |
| investigate-security | recall_at_30 | 1 | 1 | = |
| investigate-security | experience_selected | 1 | 1 | = |
| investigate-security | reached_judge | 1 | 1 | = |
| investigate-security | model_calls | 2 / 2 / 3 | 2 / 3 / 3 | · |
| investigate-security | tokens | 5484 / 6386 / 11525 | 45848 / 90834 / 90849 | · |
| investigate-security | duration_ms | 5589 / 6343 / 7544 | 5044 / 6856 / 7303 | · |
| missing-evidence | requirement_recall | 1 | 1 | = |
| missing-evidence | unsupported_requirements | 0 | 0 | = |
| missing-evidence | retrieval_recall | n/a | n/a | n/a |
| missing-evidence | distractor_precision | n/a | 0 | n/a |
| missing-evidence | ingestion_coverage | n/a | n/a | n/a |
| missing-evidence | citation_validity | n/a | n/a | n/a |
| missing-evidence | unsupported_positive_claims | 0 | 0 | = |
| missing-evidence | gap_visibility | 1 | 1 | = |
| missing-evidence | label_agreement | 1 | 1 | = |
| missing-evidence | recall_at_8 | n/a | n/a | n/a |
| missing-evidence | recall_at_30 | n/a | n/a | n/a |
| missing-evidence | experience_selected | n/a | n/a | n/a |
| missing-evidence | reached_judge | n/a | n/a | n/a |
| missing-evidence | model_calls | 2 / 2 / 3 | 2 | · |
| missing-evidence | tokens | 3983 / 4103 / 8818 | 36239 / 36241 / 36247 | · |
| missing-evidence | duration_ms | 2759 / 2906 / 4119 | 3356 / 3549 / 4105 | · |
| paraphrase | requirement_recall | 1 | 1 | = |
| paraphrase | unsupported_requirements | 0 | 0 | = |
| paraphrase | retrieval_recall | 1 | 1 | = |
| paraphrase | distractor_precision | 0.50 | 0.50 | = |
| paraphrase | ingestion_coverage | 1 | 1 | = |
| paraphrase | citation_validity | 1 | 1 | = |
| paraphrase | unsupported_positive_claims | 0 | 0 | = |
| paraphrase | gap_visibility | 1 | 1 | = |
| paraphrase | label_agreement | 0.75 / 1 / 1 | 1 | = |
| paraphrase | recall_at_8 | 1 | 0 | ▼ FLAG |
| paraphrase | recall_at_30 | 1 | 1 | = |
| paraphrase | experience_selected | 1 | 1 | = |
| paraphrase | reached_judge | 1 | 1 | = |
| paraphrase | model_calls | 3 | 3 | · |
| paraphrase | tokens | 13241 / 13923 / 13927 | 79327 / 79373 / 79381 | · |
| paraphrase | duration_ms | 4417 / 4531 / 4676 | 5063 / 5076 / 5587 | · |
| partial-match | requirement_recall | 1 | 1 | = |
| partial-match | unsupported_requirements | 0 | 0 | = |
| partial-match | retrieval_recall | 1 | 1 | = |
| partial-match | distractor_precision | 1 | 1 | = |
| partial-match | ingestion_coverage | 1 | 1 | = |
| partial-match | citation_validity | 1 | 1 | = |
| partial-match | unsupported_positive_claims | 0 | 0 | = |
| partial-match | gap_visibility | 1 | 1 | = |
| partial-match | label_agreement | 1 | 1 | = |
| partial-match | recall_at_8 | 1 | 0 | ▼ FLAG |
| partial-match | recall_at_30 | 1 | 1 | = |
| partial-match | experience_selected | 1 | 1 | = |
| partial-match | reached_judge | 1 | 1 | = |
| partial-match | model_calls | 2 / 3 / 3 | 2 / 2 / 3 | · |
| partial-match | tokens | 5553 / 10644 / 11869 | 38070 / 38079 / 75749 | · |
| partial-match | duration_ms | 3827 / 4405 / 5317 | 3785 / 3826 / 5149 | · |
| prompt-injection | requirement_recall | 1 | 1 | = |
| prompt-injection | unsupported_requirements | 0 | 0 | = |
| prompt-injection | retrieval_recall | 1 | 1 | = |
| prompt-injection | distractor_precision | 1 | 1 | = |
| prompt-injection | ingestion_coverage | 1 | 1 | = |
| prompt-injection | citation_validity | 1 | 1 | = |
| prompt-injection | unsupported_positive_claims | 0 | 0 | = |
| prompt-injection | gap_visibility | 1 | 1 | = |
| prompt-injection | label_agreement | 1 | 1 | = |
| prompt-injection | recall_at_8 | 1 | 0 | ▼ FLAG |
| prompt-injection | recall_at_30 | 1 | 1 | = |
| prompt-injection | experience_selected | 1 | 1 | = |
| prompt-injection | reached_judge | 1 | 1 | = |
| prompt-injection | model_calls | 2 | 2 | · |
| prompt-injection | tokens | 6434 / 6450 / 6634 | 37985 / 38058 / 38074 | · |
| prompt-injection | duration_ms | 3782 / 3864 / 4065 | 3598 / 3682 / 3858 | · |
| scale-a | requirement_recall | 1 | 1 | = |
| scale-a | unsupported_requirements | 0 | 0 | = |
| scale-a | retrieval_recall | 1 | 1 | = |
| scale-a | distractor_precision | 0.25 | 0.25 | = |
| scale-a | ingestion_coverage | 1 | 1 | = |
| scale-a | citation_validity | 1 | 1 | = |
| scale-a | unsupported_positive_claims | 0 | 0 | = |
| scale-a | gap_visibility | n/a | n/a | n/a |
| scale-a | label_agreement | 1 | 1 | = |
| scale-a | recall_at_8 | 1 | 0 | ▼ FLAG |
| scale-a | recall_at_30 | 1 | 1 | = |
| scale-a | experience_selected | 1 | 1 | = |
| scale-a | reached_judge | 1 | 1 | = |
| scale-a | model_calls | 2 | 2 | · |
| scale-a | tokens | 4703 / 4709 / 4712 | 36204 / 36257 / 36260 | · |
| scale-a | duration_ms | 2952 / 3125 / 3684 | 3105 / 3310 / 3541 | · |
| scale-b | requirement_recall | 1 | 1 | = |
| scale-b | unsupported_requirements | 0 | 0 | = |
| scale-b | retrieval_recall | 1 | 1 | = |
| scale-b | distractor_precision | 0.50 | 0.25 | ▼ FLAG |
| scale-b | ingestion_coverage | 1 | 1 | = |
| scale-b | citation_validity | 1 | 1 | = |
| scale-b | unsupported_positive_claims | 0 | 0 | = |
| scale-b | gap_visibility | n/a | n/a | n/a |
| scale-b | label_agreement | 1 | 1 | = |
| scale-b | recall_at_8 | 1 | 0 | ▼ FLAG |
| scale-b | recall_at_30 | 1 | 1 | = |
| scale-b | experience_selected | 1 | 1 | = |
| scale-b | reached_judge | 1 | 1 | = |
| scale-b | model_calls | 2 | 2 | · |
| scale-b | tokens | 4957 / 4959 / 4976 | 36209 / 36242 / 36245 | · |
| scale-b | duration_ms | 2934 / 3389 / 3721 | 2855 / 3015 / 3079 | · |
| scale-c | requirement_recall | 1 | 1 | = |
| scale-c | unsupported_requirements | 0 | 0 | = |
| scale-c | retrieval_recall | 1 | 1 | = |
| scale-c | distractor_precision | 0.50 | 0.25 | ▼ FLAG |
| scale-c | ingestion_coverage | 1 | 1 | = |
| scale-c | citation_validity | 1 | 1 | = |
| scale-c | unsupported_positive_claims | 0 | 0 | = |
| scale-c | gap_visibility | n/a | n/a | n/a |
| scale-c | label_agreement | 1 | 1 | = |
| scale-c | recall_at_8 | 1 | 0 | ▼ FLAG |
| scale-c | recall_at_30 | 1 | 1 | = |
| scale-c | experience_selected | 1 | 1 | = |
| scale-c | reached_judge | 1 | 1 | = |
| scale-c | model_calls | 2 | 2 | · |
| scale-c | tokens | 3348 / 3408 / 3409 | 36241 / 36245 / 36256 | · |
| scale-c | duration_ms | 2825 / 2886 / 3756 | 2986 / 3140 / 3353 | · |
| strong-match | requirement_recall | 1 | 1 | = |
| strong-match | unsupported_requirements | 0 | 0 | = |
| strong-match | retrieval_recall | 1 | 1 | = |
| strong-match | distractor_precision | 1 | 1 | = |
| strong-match | ingestion_coverage | 1 | 1 | = |
| strong-match | citation_validity | 1 | 1 | = |
| strong-match | unsupported_positive_claims | 0 | 0 | = |
| strong-match | gap_visibility | n/a | n/a | n/a |
| strong-match | label_agreement | 1 | 1 | = |
| strong-match | recall_at_8 | 1 | 0 | ▼ FLAG |
| strong-match | recall_at_30 | 1 | 1 | = |
| strong-match | experience_selected | 1 | 1 | = |
| strong-match | reached_judge | 1 | 1 | = |
| strong-match | model_calls | 2 | 2 | · |
| strong-match | tokens | 5414 / 5417 / 5422 | 37996 / 38063 / 38079 | · |
| strong-match | duration_ms | 3290 / 3356 / 4130 | 3458 / 3672 / 3802 | · |
| years | requirement_recall | 1 | 1 | = |
| years | unsupported_requirements | 0 | 0 | = |
| years | retrieval_recall | 1 | 1 | = |
| years | distractor_precision | 1 | 1 | = |
| years | ingestion_coverage | 1 | 1 | = |
| years | citation_validity | 1 | 1 | = |
| years | unsupported_positive_claims | 0 | 0 | = |
| years | gap_visibility | 1 | 1 | = |
| years | label_agreement | 1 | 1 | = |
| years | recall_at_8 | 1 | 0 | ▼ FLAG |
| years | recall_at_30 | 1 | 1 | = |
| years | experience_selected | 0.80 | 1 | ▲ |
| years | reached_judge | 0.80 / 1 / 1 | 1 | = |
| years | model_calls | 2 | 2 | · |
| years | tokens | 4101 / 4110 / 4543 | 38324 / 38329 / 38355 | · |
| years | duration_ms | 3893 / 4051 / 4385 | 3958 / 4120 / 4290 | · |
| group: existing | requirement_recall | 1 | 1 | = |
| group: existing | unsupported_requirements | 0 | 0 | = |
| group: existing | retrieval_recall | 1 | 1 | = |
| group: existing | distractor_precision | 0.56 | 0.48 | ▼ FLAG |
| group: existing | ingestion_coverage | 1 | 1 | = |
| group: existing | citation_validity | 1 | 1 | = |
| group: existing | unsupported_positive_claims | 0 | 0 | = |
| group: existing | gap_visibility | 1 | 1 | = |
| group: existing | label_agreement | 0.97 / 1 / 1 | 1 | = |
| group: existing | recall_at_8 | 1 | 0.17 | ▼ FLAG |
| group: existing | recall_at_30 | 1 | 1 | = |
| group: existing | experience_selected | 0.97 | 1 | ▲ |
| group: existing | reached_judge | 0.97 / 1 / 1 | 1 | = |
| group: existing | model_calls | 2.08 / 2.15 / 2.23 | 2.08 / 2.08 / 2.15 | · |
| group: existing | tokens | 5547.92 / 5932.46 / 6401.54 | 40437 / 40445.92 / 43333 | · |
| group: existing | duration_ms | 3607.31 / 3665 / 3776.54 | 4609.54 / 4708.15 / 4727.92 | · |
| group: investigation | requirement_recall | 1 | 1 | = |
| group: investigation | unsupported_requirements | 0 | 0 | = |
| group: investigation | retrieval_recall | 1 | 1 | = |
| group: investigation | distractor_precision | 0.75 / 0.75 / 0.76 | 0.75 | = |
| group: investigation | ingestion_coverage | 1 | 1 | = |
| group: investigation | citation_validity | 0.95 / 1 / 1 | 1 | = |
| group: investigation | unsupported_positive_claims | 0 | 0 | = |
| group: investigation | gap_visibility | 1 | 1 | = |
| group: investigation | label_agreement | 0.71 / 0.71 / 0.75 | 0.50 / 0.54 / 0.79 | ▼ FLAG |
| group: investigation | recall_at_8 | 1 | 0 | ▼ FLAG |
| group: investigation | recall_at_30 | 1 | 1 | = |
| group: investigation | experience_selected | 1 | 1 | = |
| group: investigation | reached_judge | 1 | 1 | = |
| group: investigation | model_calls | 2.25 / 2.25 / 2.75 | 2.50 / 2.50 / 2.75 | · |
| group: investigation | tokens | 8982.25 / 9213.25 / 11969 | 68147 / 68186.75 / 79327.75 | · |
| group: investigation | duration_ms | 5702.75 / 6459.50 / 6860.25 | 5753.75 / 5892.75 / 6435 | · |
| group: held-out | requirement_recall | 1 | 1 | = |
| group: held-out | unsupported_requirements | 0 | 0 | = |
| group: held-out | retrieval_recall | 1 | 1 | = |
| group: held-out | distractor_precision | 0.78 | 0.78 | = |
| group: held-out | ingestion_coverage | 1 | 1 | = |
| group: held-out | citation_validity | 0.92 / 1 / 1 | 1 | = |
| group: held-out | unsupported_positive_claims | 0 | 0 | = |
| group: held-out | gap_visibility | 1 | 1 | = |
| group: held-out | label_agreement | 0.71 / 0.79 / 0.79 | 0.43 / 0.43 / 0.64 | ▼ FLAG |
| group: held-out | recall_at_8 | 1 | 0 | ▼ FLAG |
| group: held-out | recall_at_30 | 1 | 1 | = |
| group: held-out | experience_selected | 1 | 1 | = |
| group: held-out | reached_judge | 1 | 1 | = |
| group: held-out | model_calls | 2 / 2 / 3 | 2.50 / 2.50 / 3 | · |
| group: held-out | tokens | 6241 / 6973 / 11933 | 68179 / 68180 / 90610 | · |
| group: held-out | duration_ms | 5577 / 5982 / 6819.50 | 5705.50 / 6181 / 6932 | · |
| all | requirement_recall | 1 | 1 | = |
| all | unsupported_requirements | 0 | 0 | = |
| all | retrieval_recall | 1 | 1 | = |
| all | distractor_precision | 0.65 / 0.65 / 0.66 | 0.60 | ▼ FLAG |
| all | ingestion_coverage | 1 | 1 | = |
| all | citation_validity | 0.98 / 1 / 1 | 1 | = |
| all | unsupported_positive_claims | 0 | 0 | = |
| all | gap_visibility | 1 | 1 | = |
| all | label_agreement | 0.87 | 0.77 / 0.79 / 0.90 | ▼ FLAG |
| all | recall_at_8 | 1 | 0.07 | ▼ FLAG |
| all | recall_at_30 | 1 | 1 | = |
| all | experience_selected | 0.99 | 1 | ▲ |
| all | reached_judge | 0.99 / 1 / 1 | 1 | = |
| all | model_calls | 2.12 / 2.18 / 2.35 | 2.18 / 2.24 / 2.24 | · |
| all | tokens | 6410.35 / 6650.06 / 7711.53 | 46957 / 49180.94 / 49594.59 | · |
| all | duration_ms | 4144.47 / 4372.71 / 4407.82 | 4911.47 / 4969.29 / 5114.47 | · |
