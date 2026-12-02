# Comparison: jd-fit-live

- Baseline: 20261202-0940-live-candidate-b (3 run(s), commit 542184a02165, fail)
- Candidate: 20261202-0940-live-final-ceiling (3 run(s), commit 542184a02165, fail)
- Baseline configuration: {"jd_fit":{"model":"gemini-3.5-flash-lite","requirement_prompt":"jd-fit-requirements-v2","report_prompt":"jd-fit-report-v3","validation":"jd-fit-validation-v1"},"ceiling":false}
- Candidate configuration: {"jd_fit":{"model":"gemini-3.5-flash-lite","requirement_prompt":"jd-fit-requirements-v2","report_prompt":"jd-fit-report-v3","validation":"jd-fit-validation-v1"},"ceiling":true}

Ranges read min / median / max. A metric is flagged when the candidate's median falls outside the baseline's range in the worse direction.

**14 regression(s) flagged:**
- recall_at_8 for education went from 1 to 0.33 (higher-is-better).
- recall_at_8 for exact-term went from 1 to 0 (higher-is-better).
- recall_at_8 for paraphrase went from 1 to 0 (higher-is-better).
- recall_at_8 for partial-match went from 1 to 0 (higher-is-better).
- recall_at_8 for prompt-injection went from 1 to 0 (higher-is-better).
- recall_at_8 for scale-a went from 1 to 0 (higher-is-better).
- distractor_precision for scale-b went from 0.40 to 0.25 (higher-is-better).
- recall_at_8 for scale-b went from 1 to 0 (higher-is-better).
- distractor_precision for scale-c went from 0.33 / 0.40 / 0.40 to 0.25 (higher-is-better).
- recall_at_8 for scale-c went from 1 to 0 (higher-is-better).
- recall_at_8 for strong-match went from 1 to 0 (higher-is-better).
- recall_at_8 for years went from 1 to 0 (higher-is-better).
- distractor_precision for all went from 0.52 / 0.53 / 0.53 to 0.48 (higher-is-better).
- recall_at_8 for all went from 1 to 0.17 (higher-is-better).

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
| missing-evidence | requirement_recall | 1 | 1 | = |
| missing-evidence | unsupported_requirements | 0 | 0 | = |
| missing-evidence | retrieval_recall | n/a | n/a | n/a |
| missing-evidence | distractor_precision | 0 | 0 | = |
| missing-evidence | ingestion_coverage | n/a | n/a | n/a |
| missing-evidence | citation_validity | n/a | n/a | n/a |
| missing-evidence | unsupported_positive_claims | 0 | 0 | = |
| missing-evidence | gap_visibility | 1 | 1 | = |
| missing-evidence | label_agreement | 1 | 1 | = |
| missing-evidence | recall_at_8 | n/a | n/a | n/a |
| missing-evidence | recall_at_30 | n/a | n/a | n/a |
| missing-evidence | experience_selected | n/a | n/a | n/a |
| missing-evidence | reached_judge | n/a | n/a | n/a |
| paraphrase | requirement_recall | 1 | 1 | = |
| paraphrase | unsupported_requirements | 0 | 0 | = |
| paraphrase | retrieval_recall | 1 | 1 | = |
| paraphrase | distractor_precision | 0.50 | 0.50 | = |
| paraphrase | ingestion_coverage | 1 | 1 | = |
| paraphrase | citation_validity | 1 | 1 | = |
| paraphrase | unsupported_positive_claims | 0 | 0 | = |
| paraphrase | gap_visibility | 1 | 1 | = |
| paraphrase | label_agreement | 1 | 1 | = |
| paraphrase | recall_at_8 | 1 | 0 | ▼ FLAG |
| paraphrase | recall_at_30 | 1 | 1 | = |
| paraphrase | experience_selected | 1 | 1 | = |
| paraphrase | reached_judge | 1 | 1 | = |
| partial-match | requirement_recall | 1 | 1 | = |
| partial-match | unsupported_requirements | 0 | 0 | = |
| partial-match | retrieval_recall | 1 | 1 | = |
| partial-match | distractor_precision | 1 | 1 | = |
| partial-match | ingestion_coverage | 1 | 1 | = |
| partial-match | citation_validity | 1 | 1 | = |
| partial-match | unsupported_positive_claims | 0 | 0 | = |
| partial-match | gap_visibility | 1 | 1 | = |
| partial-match | label_agreement | 0.67 | 1 | ▲ |
| partial-match | recall_at_8 | 1 | 0 | ▼ FLAG |
| partial-match | recall_at_30 | 1 | 1 | = |
| partial-match | experience_selected | 1 | 1 | = |
| partial-match | reached_judge | 1 | 1 | = |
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
| scale-b | requirement_recall | 1 | 1 | = |
| scale-b | unsupported_requirements | 0 | 0 | = |
| scale-b | retrieval_recall | 1 | 1 | = |
| scale-b | distractor_precision | 0.40 | 0.25 | ▼ FLAG |
| scale-b | ingestion_coverage | 1 | 1 | = |
| scale-b | citation_validity | 1 | 1 | = |
| scale-b | unsupported_positive_claims | 0 | 0 | = |
| scale-b | gap_visibility | n/a | n/a | n/a |
| scale-b | label_agreement | 1 | 1 | = |
| scale-b | recall_at_8 | 1 | 0 | ▼ FLAG |
| scale-b | recall_at_30 | 1 | 1 | = |
| scale-b | experience_selected | 1 | 1 | = |
| scale-b | reached_judge | 1 | 1 | = |
| scale-c | requirement_recall | 1 | 1 | = |
| scale-c | unsupported_requirements | 0 | 0 | = |
| scale-c | retrieval_recall | 1 | 1 | = |
| scale-c | distractor_precision | 0.33 / 0.40 / 0.40 | 0.25 | ▼ FLAG |
| scale-c | ingestion_coverage | 1 | 1 | = |
| scale-c | citation_validity | 1 | 1 | = |
| scale-c | unsupported_positive_claims | 0 | 0 | = |
| scale-c | gap_visibility | n/a | n/a | n/a |
| scale-c | label_agreement | 1 | 1 | = |
| scale-c | recall_at_8 | 1 | 0 | ▼ FLAG |
| scale-c | recall_at_30 | 1 | 1 | = |
| scale-c | experience_selected | 1 | 1 | = |
| scale-c | reached_judge | 1 | 1 | = |
| strong-match | requirement_recall | 1 | 1 | = |
| strong-match | unsupported_requirements | 0 | 0 | = |
| strong-match | retrieval_recall | 1 | 1 | = |
| strong-match | distractor_precision | 1 | 1 | = |
| strong-match | ingestion_coverage | 1 | 1 | = |
| strong-match | citation_validity | 1 | 1 | = |
| strong-match | unsupported_positive_claims | 0 | 0 | = |
| strong-match | gap_visibility | n/a | n/a | n/a |
| strong-match | label_agreement | 0.67 / 0.67 / 1 | 1 | = |
| strong-match | recall_at_8 | 1 | 0 | ▼ FLAG |
| strong-match | recall_at_30 | 1 | 1 | = |
| strong-match | experience_selected | 1 | 1 | = |
| strong-match | reached_judge | 1 | 1 | = |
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
| all | requirement_recall | 1 | 1 | = |
| all | unsupported_requirements | 0 | 0 | = |
| all | retrieval_recall | 1 | 1 | = |
| all | distractor_precision | 0.52 / 0.53 / 0.53 | 0.48 | ▼ FLAG |
| all | ingestion_coverage | 1 | 1 | = |
| all | citation_validity | 1 | 1 | = |
| all | unsupported_positive_claims | 0 | 0 | = |
| all | gap_visibility | 1 | 1 | = |
| all | label_agreement | 0.94 / 0.94 / 0.97 | 1 | ▲ |
| all | recall_at_8 | 1 | 0.17 | ▼ FLAG |
| all | recall_at_30 | 1 | 1 | = |
| all | experience_selected | 0.97 | 1 | ▲ |
| all | reached_judge | 0.97 / 1 / 1 | 1 | = |
