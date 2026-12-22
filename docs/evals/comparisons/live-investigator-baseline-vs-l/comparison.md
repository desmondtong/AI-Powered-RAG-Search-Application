# Comparison: jd-fit-live

- Baseline: 20261222-1424-live-investigator-baseline-2 (3 run(s), commit 6faaf8e1039e, fail)
- Candidate: 20261222-1439-live-investigator-candidate-l (3 run(s), commit c5bbd4cc95e6, fail)
- Baseline configuration: {"jd_fit":{"model":"gemini-3.5-flash-lite","requirement_prompt":"jd-fit-requirements-v2","report_prompt":"jd-fit-report-v3","validation":"jd-fit-validation-v1"},"ceiling":false}
- Candidate configuration: {"jd_fit":{"model":"gemini-3.5-flash-lite","requirement_prompt":"jd-fit-requirements-v3","report_prompt":"jd-fit-report-v3","validation":"jd-fit-validation-v1"},"ceiling":false}

Ranges read min / median / max. A metric is flagged when the candidate's median falls outside the baseline's range in the worse direction.

**1 regression(s) flagged:**
- label_agreement for partial-match went from 1 to 0.67 (higher-is-better).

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
| active-vs-latest | tokens | 3438 / 3851 / 3864 | 3998 / 4001 / 4822 | · |
| active-vs-latest | duration_ms | 3206 / 3233 / 3252 | 3135 / 3148 / 3305 | · |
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
| distractor-heavy | model_calls | 2 | 2 | · |
| distractor-heavy | tokens | 4271 / 4275 / 4455 | 4335 / 4581 / 4617 | · |
| distractor-heavy | duration_ms | 2874 / 2955 / 3699 | 2840 / 3064 / 4526 | · |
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
| education | model_calls | 2 | 2 | · |
| education | tokens | 5173 / 5185 / 5391 | 5156 / 5330 / 5333 | · |
| education | duration_ms | 3726 / 3940 / 4491 | 3798 / 4300 / 4349 | · |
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
| exact-term | model_calls | 2 | 2 | · |
| exact-term | tokens | 6259 / 6263 / 6273 | 6395 / 6417 / 6421 | · |
| exact-term | duration_ms | 3512 / 3512 / 4190 | 3657 / 3699 / 3785 | · |
| investigate-data | requirement_recall | 1 | 1 | = |
| investigate-data | unsupported_requirements | 0 | 0 | = |
| investigate-data | retrieval_recall | 1 | 1 | = |
| investigate-data | distractor_precision | 0.71 | 0.71 | = |
| investigate-data | ingestion_coverage | 1 | 1 | = |
| investigate-data | citation_validity | 1 | 1 | = |
| investigate-data | unsupported_positive_claims | 0 | 0 | = |
| investigate-data | gap_visibility | n/a | n/a | n/a |
| investigate-data | label_agreement | 0.71 | 0.71 / 0.71 / 0.86 | = |
| investigate-data | recall_at_8 | 1 | 1 | = |
| investigate-data | recall_at_30 | 1 | 1 | = |
| investigate-data | experience_selected | 1 | 1 | = |
| investigate-data | reached_judge | 1 | 1 | = |
| investigate-data | model_calls | 3 | 2 / 2 / 3 | · |
| investigate-data | tokens | 14122 / 14295 / 14464 | 7100 / 7146 / 13676 | · |
| investigate-data | duration_ms | 6486 / 6628 / 6820 | 5335 / 5890 / 6981 | · |
| investigate-platform | requirement_recall | 1 | 1 | = |
| investigate-platform | unsupported_requirements | 0 | 0 | = |
| investigate-platform | retrieval_recall | 1 | 1 | = |
| investigate-platform | distractor_precision | 0.71 / 0.71 / 0.77 | 0.71 | = |
| investigate-platform | ingestion_coverage | 1 | 1 | = |
| investigate-platform | citation_validity | 1 | 1 | = |
| investigate-platform | unsupported_positive_claims | 0 | 0 | = |
| investigate-platform | gap_visibility | 1 | 1 | = |
| investigate-platform | label_agreement | 0.57 / 0.71 / 0.71 | 0.71 / 0.71 / 0.86 | = |
| investigate-platform | recall_at_8 | 1 | 1 | = |
| investigate-platform | recall_at_30 | 1 | 1 | = |
| investigate-platform | experience_selected | 1 | 1 | = |
| investigate-platform | reached_judge | 1 | 1 | = |
| investigate-platform | model_calls | 2 | 2 | · |
| investigate-platform | tokens | 8785 / 9152 / 9546 | 8213 / 8757 / 8852 | · |
| investigate-platform | duration_ms | 5171 / 5379 / 8849 | 5011 / 5456 / 6027 | · |
| investigate-product | requirement_recall | 1 | 1 | = |
| investigate-product | unsupported_requirements | 0 | 0 | = |
| investigate-product | retrieval_recall | 1 | 1 | = |
| investigate-product | distractor_precision | 0.79 | 0.79 | = |
| investigate-product | ingestion_coverage | 1 | 1 | = |
| investigate-product | citation_validity | 0.86 / 1 / 1 | 1 | = |
| investigate-product | unsupported_positive_claims | 0 | 0 | = |
| investigate-product | gap_visibility | n/a | n/a | n/a |
| investigate-product | label_agreement | 0.57 / 0.71 / 0.86 | 0.43 / 0.86 / 1 | = |
| investigate-product | recall_at_8 | 1 | 1 | = |
| investigate-product | recall_at_30 | 1 | 1 | = |
| investigate-product | experience_selected | 1 | 1 | = |
| investigate-product | reached_judge | 1 | 1 | = |
| investigate-product | model_calls | 2 / 2 / 3 | 2 / 2 / 3 | · |
| investigate-product | tokens | 6998 / 7560 / 12341 | 6556 / 7524 / 13428 | · |
| investigate-product | duration_ms | 5565 / 5621 / 6095 | 4633 / 5048 / 6009 | · |
| investigate-security | requirement_recall | 1 | 1 | = |
| investigate-security | unsupported_requirements | 0 | 0 | = |
| investigate-security | retrieval_recall | 1 | 1 | = |
| investigate-security | distractor_precision | 0.77 | 0.77 | = |
| investigate-security | ingestion_coverage | 1 | 1 | = |
| investigate-security | citation_validity | 1 | 1 | = |
| investigate-security | unsupported_positive_claims | 0 | 0 | = |
| investigate-security | gap_visibility | 1 | 1 | = |
| investigate-security | label_agreement | 0.71 / 0.86 / 0.86 | 0.57 / 0.86 / 1 | = |
| investigate-security | recall_at_8 | 1 | 1 | = |
| investigate-security | recall_at_30 | 1 | 1 | = |
| investigate-security | experience_selected | 1 | 1 | = |
| investigate-security | reached_judge | 1 | 1 | = |
| investigate-security | model_calls | 2 / 2 / 3 | 2 / 2 / 3 | · |
| investigate-security | tokens | 5484 / 6386 / 11525 | 7269 / 7516 / 13153 | · |
| investigate-security | duration_ms | 5589 / 6343 / 7544 | 5245 / 6122 / 6703 | · |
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
| missing-evidence | model_calls | 2 / 2 / 3 | 2 | · |
| missing-evidence | tokens | 3983 / 4103 / 8818 | 4181 / 4197 / 4865 | · |
| missing-evidence | duration_ms | 2759 / 2906 / 4119 | 3146 / 3357 / 3900 | · |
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
| paraphrase | model_calls | 3 | 2 / 3 / 3 | · |
| paraphrase | tokens | 13241 / 13923 / 13927 | 6991 / 13171 / 14081 | · |
| paraphrase | duration_ms | 4417 / 4531 / 4676 | 5027 / 5109 / 5118 | · |
| partial-match | requirement_recall | 1 | 1 | = |
| partial-match | unsupported_requirements | 0 | 0 | = |
| partial-match | retrieval_recall | 1 | 1 | = |
| partial-match | distractor_precision | 1 | 1 | = |
| partial-match | ingestion_coverage | 1 | 1 | = |
| partial-match | citation_validity | 1 | 1 | = |
| partial-match | unsupported_positive_claims | 0 | 0 | = |
| partial-match | gap_visibility | 1 | 1 | = |
| partial-match | label_agreement | 1 | 0.67 | ▼ FLAG |
| partial-match | recall_at_8 | 1 | 1 | = |
| partial-match | recall_at_30 | 1 | 1 | = |
| partial-match | experience_selected | 1 | 1 | = |
| partial-match | reached_judge | 1 | 1 | = |
| partial-match | model_calls | 2 / 3 / 3 | 2 / 3 / 3 | · |
| partial-match | tokens | 5553 / 10644 / 11869 | 5695 / 10770 / 10776 | · |
| partial-match | duration_ms | 3827 / 4405 / 5317 | 3480 / 4093 / 4278 | · |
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
| prompt-injection | model_calls | 2 | 2 | · |
| prompt-injection | tokens | 6434 / 6450 / 6634 | 6423 / 6512 / 7039 | · |
| prompt-injection | duration_ms | 3782 / 3864 / 4065 | 3310 / 3621 / 3788 | · |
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
| scale-a | model_calls | 2 | 2 / 3 / 3 | · |
| scale-a | tokens | 4703 / 4709 / 4712 | 4827 / 9165 / 9172 | · |
| scale-a | duration_ms | 2952 / 3125 / 3684 | 3126 / 3819 / 3982 | · |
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
| scale-b | tokens | 4957 / 4959 / 4976 | 5040 / 5090 / 5092 | · |
| scale-b | duration_ms | 2934 / 3389 / 3721 | 2949 / 3031 / 12741 | · |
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
| scale-c | tokens | 3348 / 3408 / 3409 | 3502 / 3549 / 4075 | · |
| scale-c | duration_ms | 2825 / 2886 / 3756 | 2744 / 2824 / 3093 | · |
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
| strong-match | model_calls | 2 | 2 | · |
| strong-match | tokens | 5414 / 5417 / 5422 | 5425 / 5433 / 5547 | · |
| strong-match | duration_ms | 3290 / 3356 / 4130 | 3182 / 3231 / 3719 | · |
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
| years | reached_judge | 0.80 / 1 / 1 | 1 | = |
| years | model_calls | 2 | 2 / 2 / 3 | · |
| years | tokens | 4101 / 4110 / 4543 | 3815 / 4694 / 8743 | · |
| years | duration_ms | 3893 / 4051 / 4385 | 4283 / 4359 / 5444 | · |
| group: existing | requirement_recall | 1 | 1 | = |
| group: existing | unsupported_requirements | 0 | 0 | = |
| group: existing | retrieval_recall | 1 | 1 | = |
| group: existing | distractor_precision | 0.56 | 0.56 / 0.56 / 0.57 | = |
| group: existing | ingestion_coverage | 1 | 1 | = |
| group: existing | citation_validity | 1 | 1 | = |
| group: existing | unsupported_positive_claims | 0 | 0 | = |
| group: existing | gap_visibility | 1 | 1 | = |
| group: existing | label_agreement | 0.97 / 1 / 1 | 0.97 | = |
| group: existing | recall_at_8 | 1 | 1 | = |
| group: existing | recall_at_30 | 1 | 1 | = |
| group: existing | experience_selected | 0.97 | 0.97 | = |
| group: existing | reached_judge | 0.97 / 1 / 1 | 1 | = |
| group: existing | model_calls | 2.08 / 2.15 / 2.23 | 2.08 / 2.15 / 2.31 | · |
| group: existing | tokens | 5547.92 / 5932.46 / 6401.54 | 5586.62 / 5969.38 / 6849.85 | · |
| group: existing | duration_ms | 3607.31 / 3665 / 3776.54 | 3656.15 / 3713.08 / 4504.62 | · |
| group: investigation | requirement_recall | 1 | 1 | = |
| group: investigation | unsupported_requirements | 0 | 0 | = |
| group: investigation | retrieval_recall | 1 | 1 | = |
| group: investigation | distractor_precision | 0.75 / 0.75 / 0.76 | 0.75 | = |
| group: investigation | ingestion_coverage | 1 | 1 | = |
| group: investigation | citation_validity | 0.95 / 1 / 1 | 1 | = |
| group: investigation | unsupported_positive_claims | 0 | 0 | = |
| group: investigation | gap_visibility | 1 | 1 | = |
| group: investigation | label_agreement | 0.71 / 0.71 / 0.75 | 0.71 / 0.79 / 0.82 | ▲ |
| group: investigation | recall_at_8 | 1 | 1 | = |
| group: investigation | recall_at_30 | 1 | 1 | = |
| group: investigation | experience_selected | 1 | 1 | = |
| group: investigation | reached_judge | 1 | 1 | = |
| group: investigation | model_calls | 2.25 / 2.25 / 2.75 | 2 / 2.25 / 2.50 | · |
| group: investigation | tokens | 8982.25 / 9213.25 / 11969 | 7674 / 8915.25 / 10708.25 | · |
| group: investigation | duration_ms | 5702.75 / 6459.50 / 6860.25 | 5629 / 5674.50 / 5811.50 | · |
| group: held-out | requirement_recall | 1 | 1 | = |
| group: held-out | unsupported_requirements | 0 | 0 | = |
| group: held-out | retrieval_recall | 1 | 1 | = |
| group: held-out | distractor_precision | 0.78 | 0.78 | = |
| group: held-out | ingestion_coverage | 1 | 1 | = |
| group: held-out | citation_validity | 0.92 / 1 / 1 | 1 | = |
| group: held-out | unsupported_positive_claims | 0 | 0 | = |
| group: held-out | gap_visibility | 1 | 1 | = |
| group: held-out | label_agreement | 0.71 / 0.79 / 0.79 | 0.71 / 0.79 / 0.86 | = |
| group: held-out | recall_at_8 | 1 | 1 | = |
| group: held-out | recall_at_30 | 1 | 1 | = |
| group: held-out | experience_selected | 1 | 1 | = |
| group: held-out | reached_judge | 1 | 1 | = |
| group: held-out | model_calls | 2 / 2 / 3 | 2 / 2.50 / 2.50 | · |
| group: held-out | tokens | 6241 / 6973 / 11933 | 7396.50 / 9854.50 / 10472 | · |
| group: held-out | duration_ms | 5577 / 5982 / 6819.50 | 5585 / 5627 / 5668 | · |
| all | requirement_recall | 1 | 1 | = |
| all | unsupported_requirements | 0 | 0 | = |
| all | retrieval_recall | 1 | 1 | = |
| all | distractor_precision | 0.65 / 0.65 / 0.66 | 0.65 / 0.65 / 0.66 | = |
| all | ingestion_coverage | 1 | 1 | = |
| all | citation_validity | 0.98 / 1 / 1 | 1 | = |
| all | unsupported_positive_claims | 0 | 0 | = |
| all | gap_visibility | 1 | 1 | = |
| all | label_agreement | 0.87 | 0.85 / 0.89 / 0.90 | ▲ |
| all | recall_at_8 | 1 | 1 | = |
| all | recall_at_30 | 1 | 1 | = |
| all | experience_selected | 0.99 | 0.99 | = |
| all | reached_judge | 0.99 / 1 / 1 | 1 | = |
| all | model_calls | 2.12 / 2.18 / 2.35 | 2.18 / 2.18 / 2.24 | · |
| all | tokens | 6410.35 / 6650.06 / 7711.53 | 6662.53 / 6791.71 / 7043.76 | · |
| all | duration_ms | 4144.47 / 4372.71 / 4407.82 | 4163.29 / 4174.59 / 4769.18 | · |
