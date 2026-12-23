# Comparison: jd-fit-live

- Baseline: 20261223-0540-live-investigator-control-l2 (3 run(s), commit 2551908b075b, fail)
- Candidate: 20261223-0546-live-investigator-final-i2 (3 run(s), commit 2551908b075b, fail)
- Baseline configuration: {"jd_fit":{"model":"gemini-3.5-flash-lite","requirement_prompt":"jd-fit-requirements-v3","report_prompt":"jd-fit-report-v3","validation":"jd-fit-validation-v1","investigation":null},"ceiling":false}
- Candidate configuration: {"jd_fit":{"model":"gemini-3.5-flash-lite","requirement_prompt":"jd-fit-requirements-v3","report_prompt":"jd-fit-report-v3","validation":"jd-fit-validation-v1","investigation":"jd-fit-investigation-v2"},"ceiling":false}

Ranges read min / median / max. A metric is flagged when the candidate's median falls outside the baseline's range in the worse direction.

**3 regression(s) flagged:**
- distractor_precision for distractor-heavy went from 0.40 to 0.33 / 0.33 / 0.40 (higher-is-better).
- distractor_precision for group: existing went from 0.57 to 0.54 / 0.56 / 0.57 (higher-is-better).
- distractor_precision for all went from 0.66 to 0.64 / 0.65 / 0.66 (higher-is-better).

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
| active-vs-latest | tokens | 3993 / 4836 / 4842 | 3923 / 3935 / 3999 | · |
| active-vs-latest | duration_ms | 3252 / 3618 / 3647 | 2970 / 3059 / 3775 | · |
| active-vs-latest | investigated | 0 | 0 | · |
| active-vs-latest | raised | 0 | 0 | · |
| active-vs-latest | lowered | 0 | 0 | · |
| active-vs-latest | confirmed | 0 | 0 | · |
| active-vs-latest | toward_expected | 0 | 0 | · |
| active-vs-latest | away_from_expected | 0 | 0 | · |
| active-vs-latest | kept_first_pass | 0 | 0 | · |
| active-vs-latest | tool_calls | 0 | 0 | · |
| active-vs-latest | rejected_submissions | 0 | 0 | · |
| distractor-heavy | requirement_recall | 1 | 1 | = |
| distractor-heavy | unsupported_requirements | 0 | 0 | = |
| distractor-heavy | retrieval_recall | 1 | 1 | = |
| distractor-heavy | distractor_precision | 0.40 | 0.33 / 0.33 / 0.40 | ▼ FLAG |
| distractor-heavy | ingestion_coverage | 1 | 1 | = |
| distractor-heavy | citation_validity | 1 | 1 | = |
| distractor-heavy | unsupported_positive_claims | 0 | 0 | = |
| distractor-heavy | gap_visibility | n/a | n/a | n/a |
| distractor-heavy | label_agreement | 1 | 1 | = |
| distractor-heavy | recall_at_8 | 1 | 1 | = |
| distractor-heavy | recall_at_30 | 1 | 1 | = |
| distractor-heavy | experience_selected | 1 | 1 | = |
| distractor-heavy | reached_judge | 1 | 1 | = |
| distractor-heavy | model_calls | 2 | 3 / 4 / 4 | · |
| distractor-heavy | tokens | 4394 / 4586 / 4676 | 6675 / 8885 / 8930 | · |
| distractor-heavy | duration_ms | 2983 / 3086 / 3113 | 3567 / 3880 / 4631 | · |
| distractor-heavy | investigated | 0 | 1 / 2 / 2 | · |
| distractor-heavy | raised | 0 | 0 | · |
| distractor-heavy | lowered | 0 | 0 | · |
| distractor-heavy | confirmed | 0 | 1 / 2 / 2 | · |
| distractor-heavy | toward_expected | 0 | 0 | · |
| distractor-heavy | away_from_expected | 0 | 0 | · |
| distractor-heavy | kept_first_pass | 0 | 0 | · |
| distractor-heavy | tool_calls | 0 | 0 | · |
| distractor-heavy | rejected_submissions | 0 | 0 | · |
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
| education | model_calls | 2 | 3 / 3 / 6 | · |
| education | tokens | 5283 / 5336 / 5355 | 7457 / 7537 / 22202 | · |
| education | duration_ms | 3657 / 4345 / 4466 | 4206 / 4587 / 8557 | · |
| education | investigated | 0 | 1 | · |
| education | raised | 0 | 0 | · |
| education | lowered | 0 | 0 | · |
| education | confirmed | 0 | 1 | · |
| education | toward_expected | 0 | 0 | · |
| education | away_from_expected | 0 | 0 | · |
| education | kept_first_pass | 0 | 0 | · |
| education | tool_calls | 0 | 0 / 0 / 3 | · |
| education | rejected_submissions | 0 | 0 | · |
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
| exact-term | model_calls | 2 | 5 / 6 / 7 | · |
| exact-term | tokens | 6329 / 6410 / 6779 | 16371 / 21324 / 27223 | · |
| exact-term | duration_ms | 3302 / 3667 / 4157 | 6925 / 7424 / 8817 | · |
| exact-term | investigated | 0 | 1 | · |
| exact-term | raised | 0 | 0 | · |
| exact-term | lowered | 0 | 0 | · |
| exact-term | confirmed | 0 | 1 | · |
| exact-term | toward_expected | 0 | 0 | · |
| exact-term | away_from_expected | 0 | 0 | · |
| exact-term | kept_first_pass | 0 | 0 | · |
| exact-term | tool_calls | 0 | 2 / 3 / 4 | · |
| exact-term | rejected_submissions | 0 | 0 | · |
| investigate-data | requirement_recall | 1 | 1 | = |
| investigate-data | unsupported_requirements | 0 | 0 | = |
| investigate-data | retrieval_recall | 1 | 1 | = |
| investigate-data | distractor_precision | 0.71 | 0.71 | = |
| investigate-data | ingestion_coverage | 1 | 1 | = |
| investigate-data | citation_validity | 1 | 1 | = |
| investigate-data | unsupported_positive_claims | 0 | 0 | = |
| investigate-data | gap_visibility | n/a | n/a | n/a |
| investigate-data | label_agreement | 0.43 / 0.57 / 0.71 | 0.86 | ▲ |
| investigate-data | recall_at_8 | 1 | 1 | = |
| investigate-data | recall_at_30 | 1 | 1 | = |
| investigate-data | experience_selected | 1 | 1 | = |
| investigate-data | reached_judge | 1 | 1 | = |
| investigate-data | model_calls | 2 / 3 / 3 | 21 / 22 / 26 | · |
| investigate-data | tokens | 7010 / 13631 / 14364 | 75735 / 80666 / 100581 | · |
| investigate-data | duration_ms | 4707 / 6849 / 9759 | 12453 / 13459 / 13541 | · |
| investigate-data | investigated | 0 | 7 | · |
| investigate-data | raised | 0 | 1 / 2 / 2 | · |
| investigate-data | lowered | 0 | 0 | · |
| investigate-data | confirmed | 0 | 5 / 5 / 6 | · |
| investigate-data | toward_expected | 0 | 0 / 1 / 1 | · |
| investigate-data | away_from_expected | 0 | 0 | · |
| investigate-data | kept_first_pass | 0 | 0 | · |
| investigate-data | tool_calls | 0 | 10 / 12 / 15 | · |
| investigate-data | rejected_submissions | 0 | 1 | · |
| investigate-platform | requirement_recall | 1 | 1 | = |
| investigate-platform | unsupported_requirements | 0 | 0 | = |
| investigate-platform | retrieval_recall | 1 | 1 | = |
| investigate-platform | distractor_precision | 0.71 | 0.71 | = |
| investigate-platform | ingestion_coverage | 1 | 1 | = |
| investigate-platform | citation_validity | 1 | 1 | = |
| investigate-platform | unsupported_positive_claims | 0 | 0 | = |
| investigate-platform | gap_visibility | 1 | 1 | = |
| investigate-platform | label_agreement | 0.86 | 0.86 / 1 / 1 | ▲ |
| investigate-platform | recall_at_8 | 1 | 1 | = |
| investigate-platform | recall_at_30 | 1 | 1 | = |
| investigate-platform | experience_selected | 1 | 1 | = |
| investigate-platform | reached_judge | 1 | 1 | = |
| investigate-platform | model_calls | 2 / 2 / 3 | 23 / 24 / 26 | · |
| investigate-platform | tokens | 8272 / 8895 / 18609 | 96247 / 103381 / 115379 | · |
| investigate-platform | duration_ms | 5084 / 5113 / 6718 | 13198 / 14389 / 14790 | · |
| investigate-platform | investigated | 0 | 6 | · |
| investigate-platform | raised | 0 | 0 / 0 / 1 | · |
| investigate-platform | lowered | 0 | 0 / 1 / 2 | · |
| investigate-platform | confirmed | 0 | 4 / 5 / 5 | · |
| investigate-platform | toward_expected | 0 | 1 / 1 / 2 | · |
| investigate-platform | away_from_expected | 0 | 0 | · |
| investigate-platform | kept_first_pass | 0 | 0 | · |
| investigate-platform | tool_calls | 0 | 15 / 16 / 16 | · |
| investigate-platform | rejected_submissions | 0 | 0 / 0 / 1 | · |
| investigate-product | requirement_recall | 1 | 1 | = |
| investigate-product | unsupported_requirements | 0 | 0 | = |
| investigate-product | retrieval_recall | 1 | 1 | = |
| investigate-product | distractor_precision | 0.79 | 0.79 | = |
| investigate-product | ingestion_coverage | 1 | 1 | = |
| investigate-product | citation_validity | 1 | 1 | = |
| investigate-product | unsupported_positive_claims | 0 | 0 | = |
| investigate-product | gap_visibility | n/a | n/a | n/a |
| investigate-product | label_agreement | 0.57 / 0.71 / 0.71 | 0.86 / 1 / 1 | ▲ |
| investigate-product | recall_at_8 | 1 | 1 | = |
| investigate-product | recall_at_30 | 1 | 1 | = |
| investigate-product | experience_selected | 1 | 1 | = |
| investigate-product | reached_judge | 1 | 1 | = |
| investigate-product | model_calls | 3 | 20 / 23 / 25 | · |
| investigate-product | tokens | 11658 / 12215 / 13776 | 76223 / 92400 / 102066 | · |
| investigate-product | duration_ms | 6049 / 6122 / 6561 | 9894 / 13628 / 14196 | · |
| investigate-product | investigated | 0 | 6 | · |
| investigate-product | raised | 0 | 1 / 2 / 2 | · |
| investigate-product | lowered | 0 | 1 | · |
| investigate-product | confirmed | 0 | 3 / 3 / 4 | · |
| investigate-product | toward_expected | 0 | 2 | · |
| investigate-product | away_from_expected | 0 | 0 | · |
| investigate-product | kept_first_pass | 0 | 0 | · |
| investigate-product | tool_calls | 0 | 12 / 13 / 15 | · |
| investigate-product | rejected_submissions | 0 | 0 / 1 / 1 | · |
| investigate-security | requirement_recall | 1 | 1 | = |
| investigate-security | unsupported_requirements | 0 | 0 | = |
| investigate-security | retrieval_recall | 1 | 1 | = |
| investigate-security | distractor_precision | 0.77 | 0.77 | = |
| investigate-security | ingestion_coverage | 1 | 1 | = |
| investigate-security | citation_validity | 1 | 1 | = |
| investigate-security | unsupported_positive_claims | 0 | 0 | = |
| investigate-security | gap_visibility | 1 | 1 | = |
| investigate-security | label_agreement | 0.86 / 0.86 / 1 | 1 | = |
| investigate-security | recall_at_8 | 1 | 1 | = |
| investigate-security | recall_at_30 | 1 | 1 | = |
| investigate-security | experience_selected | 1 | 1 | = |
| investigate-security | reached_judge | 1 | 1 | = |
| investigate-security | model_calls | 2 / 2 / 3 | 24 / 24 / 27 | · |
| investigate-security | tokens | 6850 / 6895 / 13076 | 85865 / 94902 / 110168 | · |
| investigate-security | duration_ms | 4904 / 5315 / 6804 | 11463 / 11889 / 11993 | · |
| investigate-security | investigated | 0 | 7 | · |
| investigate-security | raised | 0 | 0 / 0 / 2 | · |
| investigate-security | lowered | 0 | 1 / 1 / 3 | · |
| investigate-security | confirmed | 0 | 4 / 4 / 6 | · |
| investigate-security | toward_expected | 0 | 1 / 3 / 3 | · |
| investigate-security | away_from_expected | 0 | 0 | · |
| investigate-security | kept_first_pass | 0 | 0 | · |
| investigate-security | tool_calls | 0 | 13 / 14 / 17 | · |
| investigate-security | rejected_submissions | 0 | 1 / 1 / 2 | · |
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
| missing-evidence | model_calls | 2 | 11 / 11 / 12 | · |
| missing-evidence | tokens | 4177 / 4185 / 4231 | 42587 / 46115 / 50804 | · |
| missing-evidence | duration_ms | 2694 / 3375 / 3428 | 7939 / 8178 / 10501 | · |
| missing-evidence | investigated | 0 | 2 | · |
| missing-evidence | raised | 0 | 0 | · |
| missing-evidence | lowered | 0 | 0 | · |
| missing-evidence | confirmed | 0 | 2 | · |
| missing-evidence | toward_expected | 0 | 0 | · |
| missing-evidence | away_from_expected | 0 | 0 | · |
| missing-evidence | kept_first_pass | 0 | 0 | · |
| missing-evidence | tool_calls | 0 | 7 / 7 / 8 | · |
| missing-evidence | rejected_submissions | 0 | 0 | · |
| paraphrase | requirement_recall | 1 | 1 | = |
| paraphrase | unsupported_requirements | 0 | 0 | = |
| paraphrase | retrieval_recall | 1 | 1 | = |
| paraphrase | distractor_precision | 0.50 | 0.50 | = |
| paraphrase | ingestion_coverage | 1 | 1 | = |
| paraphrase | citation_validity | 1 | 1 | = |
| paraphrase | unsupported_positive_claims | 0 | 0 | = |
| paraphrase | gap_visibility | 1 | 1 | = |
| paraphrase | label_agreement | 1 | 1 | = |
| paraphrase | recall_at_8 | 1 | 1 | = |
| paraphrase | recall_at_30 | 1 | 1 | = |
| paraphrase | experience_selected | 1 | 1 | = |
| paraphrase | reached_judge | 1 | 1 | = |
| paraphrase | model_calls | 2 / 3 / 3 | 6 / 9 / 10 | · |
| paraphrase | tokens | 7315 / 13387 / 13662 | 23217 / 36666 / 37652 | · |
| paraphrase | duration_ms | 3684 / 4696 / 4988 | 8909 / 9751 / 11431 | · |
| paraphrase | investigated | 0 | 1 / 2 / 3 | · |
| paraphrase | raised | 0 | 0 / 0 / 2 | · |
| paraphrase | lowered | 0 | 0 | · |
| paraphrase | confirmed | 0 | 1 / 1 / 2 | · |
| paraphrase | toward_expected | 0 | 0 | · |
| paraphrase | away_from_expected | 0 | 0 | · |
| paraphrase | kept_first_pass | 0 | 0 | · |
| paraphrase | tool_calls | 0 | 3 / 4 / 4 | · |
| paraphrase | rejected_submissions | 0 | 0 | · |
| partial-match | requirement_recall | 1 | 1 | = |
| partial-match | unsupported_requirements | 0 | 0 | = |
| partial-match | retrieval_recall | 1 | 1 | = |
| partial-match | distractor_precision | 1 | 1 | = |
| partial-match | ingestion_coverage | 1 | 1 | = |
| partial-match | citation_validity | 1 | 1 | = |
| partial-match | unsupported_positive_claims | 0 | 0 | = |
| partial-match | gap_visibility | 1 | 1 | = |
| partial-match | label_agreement | 0.67 / 1 / 1 | 1 | = |
| partial-match | recall_at_8 | 1 | 1 | = |
| partial-match | recall_at_30 | 1 | 1 | = |
| partial-match | experience_selected | 1 | 1 | = |
| partial-match | reached_judge | 1 | 1 | = |
| partial-match | model_calls | 2 | 10 / 11 / 12 | · |
| partial-match | tokens | 5688 / 5688 / 5689 | 39929 / 44522 / 51226 | · |
| partial-match | duration_ms | 3170 / 3666 / 3688 | 9137 / 9327 / 9751 | · |
| partial-match | investigated | 0 | 2 | · |
| partial-match | raised | 0 | 0 / 1 / 1 | · |
| partial-match | lowered | 0 | 0 | · |
| partial-match | confirmed | 0 | 1 / 1 / 2 | · |
| partial-match | toward_expected | 0 | 0 / 1 / 1 | · |
| partial-match | away_from_expected | 0 | 0 | · |
| partial-match | kept_first_pass | 0 | 0 | · |
| partial-match | tool_calls | 0 | 4 / 6 / 6 | · |
| partial-match | rejected_submissions | 0 | 0 / 1 / 1 | · |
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
| prompt-injection | model_calls | 2 / 2 / 3 | 6 / 6 / 7 | · |
| prompt-injection | tokens | 6212 / 6518 / 13016 | 19587 / 20893 / 27153 | · |
| prompt-injection | duration_ms | 3349 / 3354 / 4512 | 7072 / 7840 / 8728 | · |
| prompt-injection | investigated | 0 | 1 | · |
| prompt-injection | raised | 0 | 0 | · |
| prompt-injection | lowered | 0 | 0 | · |
| prompt-injection | confirmed | 0 | 1 | · |
| prompt-injection | toward_expected | 0 | 0 | · |
| prompt-injection | away_from_expected | 0 | 0 | · |
| prompt-injection | kept_first_pass | 0 | 0 | · |
| prompt-injection | tool_calls | 0 | 2 / 3 / 4 | · |
| prompt-injection | rejected_submissions | 0 | 0 | · |
| scale-a | requirement_recall | 1 | 1 | = |
| scale-a | unsupported_requirements | 0 | 0 | = |
| scale-a | retrieval_recall | 1 | 1 | = |
| scale-a | distractor_precision | 0.25 | 0.25 | = |
| scale-a | ingestion_coverage | 1 | 1 | = |
| scale-a | citation_validity | 1 | 1 | = |
| scale-a | unsupported_positive_claims | 0 | 0 | = |
| scale-a | gap_visibility | n/a | n/a | n/a |
| scale-a | label_agreement | 0.50 / 1 / 1 | 1 | = |
| scale-a | recall_at_8 | 1 | 1 | = |
| scale-a | recall_at_30 | 1 | 1 | = |
| scale-a | experience_selected | 1 | 1 | = |
| scale-a | reached_judge | 1 | 1 | = |
| scale-a | model_calls | 2 / 2 / 3 | 2 / 5 / 6 | · |
| scale-a | tokens | 4813 / 4855 / 9137 | 5205 / 12261 / 17307 | · |
| scale-a | duration_ms | 3106 / 3468 / 3918 | 3177 / 6374 / 6603 | · |
| scale-a | investigated | 0 | 0 / 1 / 1 | · |
| scale-a | raised | 0 | 0 / 0 / 1 | · |
| scale-a | lowered | 0 | 0 | · |
| scale-a | confirmed | 0 | 0 / 0 / 1 | · |
| scale-a | toward_expected | 0 | 0 | · |
| scale-a | away_from_expected | 0 | 0 | · |
| scale-a | kept_first_pass | 0 | 0 | · |
| scale-a | tool_calls | 0 | 0 / 2 / 2 | · |
| scale-a | rejected_submissions | 0 | 0 | · |
| scale-b | requirement_recall | 1 | 1 | = |
| scale-b | unsupported_requirements | 0 | 0 | = |
| scale-b | retrieval_recall | 1 | 1 | = |
| scale-b | distractor_precision | 0.50 | 0.33 / 0.50 / 0.50 | = |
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
| scale-b | tokens | 5085 / 5091 / 5094 | 5093 / 5100 / 5161 | · |
| scale-b | duration_ms | 3114 / 3120 / 3169 | 2897 / 3318 / 3757 | · |
| scale-b | investigated | 0 | 0 | · |
| scale-b | raised | 0 | 0 | · |
| scale-b | lowered | 0 | 0 | · |
| scale-b | confirmed | 0 | 0 | · |
| scale-b | toward_expected | 0 | 0 | · |
| scale-b | away_from_expected | 0 | 0 | · |
| scale-b | kept_first_pass | 0 | 0 | · |
| scale-b | tool_calls | 0 | 0 | · |
| scale-b | rejected_submissions | 0 | 0 | · |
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
| scale-c | tokens | 3482 / 3543 / 3552 | 3553 / 3555 / 3562 | · |
| scale-c | duration_ms | 2748 / 3052 / 3492 | 2698 / 2825 / 2907 | · |
| scale-c | investigated | 0 | 0 | · |
| scale-c | raised | 0 | 0 | · |
| scale-c | lowered | 0 | 0 | · |
| scale-c | confirmed | 0 | 0 | · |
| scale-c | toward_expected | 0 | 0 | · |
| scale-c | away_from_expected | 0 | 0 | · |
| scale-c | kept_first_pass | 0 | 0 | · |
| scale-c | tool_calls | 0 | 0 | · |
| scale-c | rejected_submissions | 0 | 0 | · |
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
| strong-match | model_calls | 2 | 2 / 2 / 3 | · |
| strong-match | tokens | 5545 / 5561 / 5565 | 5427 / 5551 / 7581 | · |
| strong-match | duration_ms | 3181 / 3350 / 4127 | 3046 / 3759 / 4314 | · |
| strong-match | investigated | 0 | 0 / 0 / 1 | · |
| strong-match | raised | 0 | 0 / 0 / 1 | · |
| strong-match | lowered | 0 | 0 | · |
| strong-match | confirmed | 0 | 0 | · |
| strong-match | toward_expected | 0 | 0 | · |
| strong-match | away_from_expected | 0 | 0 | · |
| strong-match | kept_first_pass | 0 | 0 | · |
| strong-match | tool_calls | 0 | 0 | · |
| strong-match | rejected_submissions | 0 | 0 | · |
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
| years | reached_judge | 1 | 1 | = |
| years | model_calls | 2 / 2 / 3 | 9 / 10 / 11 | · |
| years | tokens | 3827 / 4674 / 8752 | 27462 / 36440 / 42355 | · |
| years | duration_ms | 3501 / 3731 / 4826 | 7394 / 8880 / 8949 | · |
| years | investigated | 0 | 2 | · |
| years | raised | 0 | 0 | · |
| years | lowered | 0 | 0 | · |
| years | confirmed | 0 | 2 | · |
| years | toward_expected | 0 | 0 | · |
| years | away_from_expected | 0 | 0 | · |
| years | kept_first_pass | 0 | 0 | · |
| years | tool_calls | 0 | 5 / 6 / 7 | · |
| years | rejected_submissions | 0 | 0 | · |
| group: existing | requirement_recall | 1 | 1 | = |
| group: existing | unsupported_requirements | 0 | 0 | = |
| group: existing | retrieval_recall | 1 | 1 | = |
| group: existing | distractor_precision | 0.57 | 0.54 / 0.56 / 0.57 | ▼ FLAG |
| group: existing | ingestion_coverage | 1 | 1 | = |
| group: existing | citation_validity | 1 | 1 | = |
| group: existing | unsupported_positive_claims | 0 | 0 | = |
| group: existing | gap_visibility | 1 | 1 | = |
| group: existing | label_agreement | 0.97 / 0.97 / 1 | 1 | = |
| group: existing | recall_at_8 | 1 | 1 | = |
| group: existing | recall_at_30 | 1 | 1 | = |
| group: existing | experience_selected | 0.97 | 0.97 | = |
| group: existing | reached_judge | 1 | 1 | = |
| group: existing | model_calls | 2.08 / 2.15 / 2.15 | 4.92 / 5.85 / 6.15 | · |
| group: existing | tokens | 5731.46 / 5996.08 / 6054.23 | 16867.54 / 19854.46 / 22079.92 | · |
| group: existing | duration_ms | 3434.54 / 3648.85 / 3670.46 | 5871.92 / 5957.62 / 6775.08 | · |
| group: existing | investigated | 0 | 11 / 15 / 15 | · |
| group: existing | raised | 0 | 1 / 1 / 4 | · |
| group: existing | lowered | 0 | 0 | · |
| group: existing | confirmed | 0 | 10 / 11 / 14 | · |
| group: existing | toward_expected | 0 | 0 / 1 / 1 | · |
| group: existing | away_from_expected | 0 | 0 | · |
| group: existing | kept_first_pass | 0 | 0 | · |
| group: existing | tool_calls | 0 | 25 / 31 / 36 | · |
| group: existing | rejected_submissions | 0 | 0 / 1 / 1 | · |
| group: investigation | requirement_recall | 1 | 1 | = |
| group: investigation | unsupported_requirements | 0 | 0 | = |
| group: investigation | retrieval_recall | 1 | 1 | = |
| group: investigation | distractor_precision | 0.75 | 0.75 | = |
| group: investigation | ingestion_coverage | 1 | 1 | = |
| group: investigation | citation_validity | 1 | 1 | = |
| group: investigation | unsupported_positive_claims | 0 | 0 | = |
| group: investigation | gap_visibility | 1 | 1 | = |
| group: investigation | label_agreement | 0.71 / 0.71 / 0.82 | 0.93 / 0.93 / 0.96 | ▲ |
| group: investigation | recall_at_8 | 1 | 1 | = |
| group: investigation | recall_at_30 | 1 | 1 | = |
| group: investigation | experience_selected | 1 | 1 | = |
| group: investigation | reached_judge | 1 | 1 | = |
| group: investigation | model_calls | 2.50 / 2.50 / 2.75 | 22 / 23.75 / 25.50 | · |
| group: investigation | tokens | 10253.25 / 10441.75 / 13117.75 | 87009.50 / 91761.75 / 104632 | · |
| group: investigation | duration_ms | 5721.50 / 6087.75 / 6687 | 12136 / 13089.75 / 13497.50 | · |
| group: investigation | investigated | 0 | 26 | · |
| group: investigation | raised | 0 | 3 / 5 / 5 | · |
| group: investigation | lowered | 0 | 2 / 4 / 5 | · |
| group: investigation | confirmed | 0 | 17 / 18 / 19 | · |
| group: investigation | toward_expected | 0 | 5 / 6 / 8 | · |
| group: investigation | away_from_expected | 0 | 0 | · |
| group: investigation | kept_first_pass | 0 | 0 | · |
| group: investigation | tool_calls | 0 | 51 / 56 / 61 | · |
| group: investigation | rejected_submissions | 0 | 2 / 4 / 4 | · |
| group: held-out | requirement_recall | 1 | 1 | = |
| group: held-out | unsupported_requirements | 0 | 0 | = |
| group: held-out | retrieval_recall | 1 | 1 | = |
| group: held-out | distractor_precision | 0.78 | 0.78 | = |
| group: held-out | ingestion_coverage | 1 | 1 | = |
| group: held-out | citation_validity | 1 | 1 | = |
| group: held-out | unsupported_positive_claims | 0 | 0 | = |
| group: held-out | gap_visibility | 1 | 1 | = |
| group: held-out | label_agreement | 0.71 / 0.79 / 0.86 | 0.93 / 1 / 1 | ▲ |
| group: held-out | recall_at_8 | 1 | 1 | = |
| group: held-out | recall_at_30 | 1 | 1 | = |
| group: held-out | experience_selected | 1 | 1 | = |
| group: held-out | reached_judge | 1 | 1 | = |
| group: held-out | model_calls | 2.50 / 2.50 / 3 | 22 / 24.50 / 25 | · |
| group: held-out | tokens | 9254 / 9555 / 13426 | 85562.50 / 93965.50 / 101284 | · |
| group: held-out | duration_ms | 5476.50 / 5938 / 6463 | 10943.50 / 12758.50 / 12829.50 | · |
| group: held-out | investigated | 0 | 13 | · |
| group: held-out | raised | 0 | 1 / 2 / 4 | · |
| group: held-out | lowered | 0 | 2 / 2 / 4 | · |
| group: held-out | confirmed | 0 | 7 / 8 / 9 | · |
| group: held-out | toward_expected | 0 | 3 / 5 / 5 | · |
| group: held-out | away_from_expected | 0 | 0 | · |
| group: held-out | kept_first_pass | 0 | 0 | · |
| group: held-out | tool_calls | 0 | 26 / 28 / 30 | · |
| group: held-out | rejected_submissions | 0 | 1 / 2 / 3 | · |
| all | requirement_recall | 1 | 1 | = |
| all | unsupported_requirements | 0 | 0 | = |
| all | retrieval_recall | 1 | 1 | = |
| all | distractor_precision | 0.66 | 0.64 / 0.65 / 0.66 | ▼ FLAG |
| all | ingestion_coverage | 1 | 1 | = |
| all | citation_validity | 1 | 1 | = |
| all | unsupported_positive_claims | 0 | 0 | = |
| all | gap_visibility | 1 | 1 | = |
| all | label_agreement | 0.85 / 0.87 / 0.90 | 0.97 / 0.97 / 0.98 | ▲ |
| all | recall_at_8 | 1 | 1 | = |
| all | recall_at_30 | 1 | 1 | = |
| all | experience_selected | 0.99 | 0.99 | = |
| all | reached_judge | 1 | 1 | = |
| all | model_calls | 2.24 | 9.35 / 9.65 / 10.71 | · |
| all | tokens | 7042.12 / 7042.24 / 7469.41 | 34489.71 / 35655.65 / 41503.94 | · |
| all | duration_ms | 4058.82 / 4153.06 / 4363.71 | 7345.82 / 7635.76 / 8356.82 | · |
| all | investigated | 0 | 37 / 41 / 41 | · |
| all | raised | 0 | 6 / 6 / 7 | · |
| all | lowered | 0 | 2 / 4 / 5 | · |
| all | confirmed | 0 | 27 / 29 / 33 | · |
| all | toward_expected | 0 | 5 / 7 / 9 | · |
| all | away_from_expected | 0 | 0 | · |
| all | kept_first_pass | 0 | 0 | · |
| all | tool_calls | 0 | 81 / 82 / 97 | · |
| all | rejected_submissions | 0 | 3 / 4 / 5 | · |
