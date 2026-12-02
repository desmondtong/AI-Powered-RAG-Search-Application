# RAG quality eval: FAIL

- Mode: live (live, non-deterministic evidence)
- Run: live-20261202T091301551Z, 2026-12-02T09:13:01.551Z to 2026-12-02T09:14:00.318Z
- Versions: fixtures rag-eval-fixture-v2, runner rag-eval-runner-v2, report rag-eval-report-v3
- JD-fit: model gemini-3.5-flash-lite, prompts jd-fit-requirements-v1 and jd-fit-report-v2, validation jd-fit-validation-v1
- Provenance: commit 6c70e4e3a61a (clean), decision run; models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite (26 calls)

| Fixture | Status | requirement_recall | unsupported_requirements | retrieval_recall | distractor_precision | ingestion_coverage | citation_validity | unsupported_positive_claims | gap_visibility |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| active-vs-latest | pass | 1.00 | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 0 | n/a |
| distractor-heavy | pass | 1.00 | 0 | 1.00 | 0.33 | 1.00 | 1.00 | 0 | n/a |
| education | pass | 1.00 | 0 | 1.00 | 0.75 | 1.00 | 1.00 | 0 | 1.00 |
| exact-term | fail | 1.00 | 0 | 1.00 | 0.29 ✗ | 1.00 | 1.00 | 0 | 1.00 |
| missing-evidence | pass | 1.00 | 0 | n/a | n/a | n/a | n/a | 0 | 1.00 |
| paraphrase | pass | 1.00 | 0 | 1.00 | 0.50 | 1.00 | 1.00 | 0 | 1.00 |
| partial-match | pass | 1.00 | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 0 | 1.00 |
| prompt-injection | pass | 1.00 | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 0 | 1.00 |
| scale-a | pass | 1.00 | 0 | 1.00 | 0.50 | 1.00 | 1.00 | 0 | n/a |
| scale-b | pass | 1.00 | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 0 | n/a |
| scale-c | pass | 1.00 | 0 | 1.00 | 0.67 | 1.00 | 1.00 | 0 | n/a |
| strong-match | pass | 1.00 | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 0 | n/a |
| years | pass | 1.00 | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 0 | 1.00 |
| all | fail | 1.00 | 0 | 1.00 | 0.65 | 1.00 | 1.00 | 0 | 1.00 |

## Measures

Not thresholded. recall_at_8 and recall_at_30 rank expected passages in the search repeated at depth 30; reached_judge counts passages in the classification request.

| Fixture | label_agreement | recall_at_8 | recall_at_30 | experience_selected | reached_judge |
| --- | --- | --- | --- | --- | --- |
| active-vs-latest | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) |
| distractor-heavy | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) |
| education | 1.00 (3/3) | 1.00 (3/3) | 1.00 (3/3) | 1.00 (3/3) | 1.00 (3/3) |
| exact-term | 1.00 (3/3) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) |
| missing-evidence | 1.00 (2/2) | n/a | n/a | n/a | n/a |
| paraphrase | 1.00 (4/4) | 1.00 (3/3) | 1.00 (3/3) | 1.00 (3/3) | 1.00 (3/3) |
| partial-match | 1.00 (3/3) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) |
| prompt-injection | 1.00 (3/3) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) |
| scale-a | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) |
| scale-b | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) |
| scale-c | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) |
| strong-match | 1.00 (3/3) | 1.00 (3/3) | 1.00 (3/3) | 1.00 (3/3) | 1.00 (3/3) |
| years | 0.67 (2/3) | 1.00 (5/5) | 1.00 (5/5) | 1.00 (5/5) | 1.00 (5/5) |
| all | 0.97 (33/34) | 1.00 (30/30) | 1.00 (30/30) | 1.00 (30/30) | 1.00 (30/30) |

## Failures

- **distractor_precision** exact-term / nomad: distractor_precision 0.2857 < threshold 0.3: Distractor "Scheduled report exports as Kubernetes CronJobs" was retrieved for "Schedule batch workloads on HashiCorp Nomad" (rank 2).
- **distractor_precision** exact-term / pulsar: distractor_precision 0.2857 < threshold 0.3: Distractor "Ran Apache Kafka clusters for the shipment event bus" was retrieved for "Operate Apache Pulsar in production" (rank 3).
- **distractor_precision** exact-term / pulsar: distractor_precision 0.2857 < threshold 0.3: Distractor "Ran NATS JetStream for driver location updates" was retrieved for "Operate Apache Pulsar in production" (rank 4).
- **distractor_precision** exact-term / pulsar: distractor_precision 0.2857 < threshold 0.3: Distractor "Ran RabbitMQ brokers for the invoice queue" was retrieved for "Operate Apache Pulsar in production" (rank 7).
- **distractor_precision** exact-term / pulsar: distractor_precision 0.2857 < threshold 0.3: Distractor "Tuned Apache Kafka consumer group rebalancing" was retrieved for "Operate Apache Pulsar in production" (rank 5).

## Findings

distractor-hit: 16, citation-invalid: 8, label-disagreement: 1

### distractor-heavy

- `distractor-hit` react-performance: Distractor "Listed React and accessibility as interests on the team wiki page" was retrieved for "React performance profiling and optimization" (rank 4).
- `distractor-hit` react-performance: Distractor "Read a blog series about React performance during onboarding" was retrieved for "React performance profiling and optimization" (rank 2).
- `distractor-hit` wcag-audits: Distractor "Attended a conference talk about accessibility" was retrieved for "Run WCAG accessibility audits and fix the findings" (rank 2).
- `distractor-hit` wcag-audits: Distractor "Listed React and accessibility as interests on the team wiki page" was retrieved for "Run WCAG accessibility audits and fix the findings" (rank 3).

### education

- `distractor-hit` master: Distractor "Finished an eight-week online course on spreadsheet dashboards" was retrieved for "Master's degree in Data Science" (rank 2).
- `citation-invalid` offline-apps: E3 (revision e48a648f-9cbd-492e-93f6-deeaf997d731, block-0007:0-58) cites another fixture's source (years).

### exact-term

- `distractor-hit` nomad: Distractor "Scheduled report exports as Kubernetes CronJobs" was retrieved for "Schedule batch workloads on HashiCorp Nomad" (rank 2).
- `distractor-hit` pulsar: Distractor "Ran Apache Kafka clusters for the shipment event bus" was retrieved for "Operate Apache Pulsar in production" (rank 3).
- `distractor-hit` pulsar: Distractor "Ran NATS JetStream for driver location updates" was retrieved for "Operate Apache Pulsar in production" (rank 4).
- `distractor-hit` pulsar: Distractor "Ran RabbitMQ brokers for the invoice queue" was retrieved for "Operate Apache Pulsar in production" (rank 7).
- `distractor-hit` pulsar: Distractor "Tuned Apache Kafka consumer group rebalancing" was retrieved for "Operate Apache Pulsar in production" (rank 5).

### paraphrase

- `distractor-hit` churn: Distractor "Wrote a wiki page explaining how the finance team forecasts reader retention" was retrieved for "Reduce customer churn through retention experiments" (rank 2).
- `distractor-hit` cloud-spend: Distractor "Attended a vendor demo about cloud spend dashboards" was retrieved for "Lower cloud infrastructure spend" (rank 2).
- `distractor-hit` conversion: Distractor "Reviewed the checkout conversion chart in the weekly product meeting" was retrieved for "Improve checkout conversion" (rank 1).

### scale-a

- `distractor-hit` cockroach: Distractor "Moved the depot planning service from MySQL to Cassandra" was retrieved for "Migrate services to CockroachDB" (rank 3).
- `distractor-hit` write-behind: Distractor "Cut p95 latency of the seat map service from 650 ms to 210 ms with a write-th..." was retrieved for "Design write-behind caching" (rank 5).
- `citation-invalid` cockroach: E10 (revision efac2058-bf17-4a04-a7c3-eae85c7c25bb, block-0033:0-101) cites another fixture's source (scale-b).
- `citation-invalid` cockroach: E12 (revision efac2058-bf17-4a04-a7c3-eae85c7c25bb, block-0038:0-99) cites another fixture's source (scale-b).
- `citation-invalid` cockroach: E4 (revision efac2058-bf17-4a04-a7c3-eae85c7c25bb, block-0008:0-97) cites another fixture's source (scale-b).
- `citation-invalid` write-behind: E11 (revision 0a8ab5f7-c53d-47f6-8feb-bd92d17fb7f9, block-0037:0-122) cites another fixture's source (scale-c).
- `citation-invalid` write-behind: E3 (revision efac2058-bf17-4a04-a7c3-eae85c7c25bb, block-0037:0-123) cites another fixture's source (scale-b).
- `citation-invalid` write-behind: E5 (revision efac2058-bf17-4a04-a7c3-eae85c7c25bb, block-0007:0-122) cites another fixture's source (scale-b).
- `citation-invalid` write-behind: E7 (revision 0a8ab5f7-c53d-47f6-8feb-bd92d17fb7f9, block-0017:0-125) cites another fixture's source (scale-c).

### scale-c

- `distractor-hit` clickhouse: Distractor "Moved the thermostat command service from Redis to Cassandra" was retrieved for "Run analytics on ClickHouse" (rank 8).

### years

- `label-disagreement` clojure-years: "3 or more years of Clojure" expected weak or partial, assessed strong.
