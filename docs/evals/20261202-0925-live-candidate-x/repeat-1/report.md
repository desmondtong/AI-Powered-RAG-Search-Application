# RAG quality eval: FAIL

- Mode: live (live, non-deterministic evidence)
- Run: live-20261202T092544481Z, 2026-12-02T09:25:44.481Z to 2026-12-02T09:26:56.285Z
- Versions: fixtures rag-eval-fixture-v2, runner rag-eval-runner-v2, report rag-eval-report-v3
- JD-fit: model gemini-3.5-flash-lite, prompts jd-fit-requirements-v2 and jd-fit-report-v3, validation jd-fit-validation-v1
- Provenance: commit 86b4ecd8c20c (clean), decision run; models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite (27 calls)

| Fixture | Status | requirement_recall | unsupported_requirements | retrieval_recall | distractor_precision | ingestion_coverage | citation_validity | unsupported_positive_claims | gap_visibility |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| active-vs-latest | pass | 1.00 | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 0 | n/a |
| distractor-heavy | pass | 1.00 | 0 | 1.00 | 0.33 | 1.00 | 1.00 | 0 | n/a |
| education | pass | 1.00 | 0 | 1.00 | 0.75 | 1.00 | 1.00 | 0 | 1.00 |
| exact-term | fail | 1.00 | 0 | 1.00 | 0.25 ✗ | 1.00 | 1.00 | 0 | 1.00 |
| missing-evidence | pass | 1.00 | 0 | n/a | n/a | n/a | n/a | 0 | 1.00 |
| paraphrase | pass | 1.00 | 0 | 1.00 | 0.50 | 1.00 | 1.00 | 0 | 1.00 |
| partial-match | pass | 1.00 | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 0 | 1.00 |
| prompt-injection | pass | 1.00 | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 0 | 1.00 |
| scale-a | fail | 1.00 | 0 | 1.00 | 0.25 ✗ | 1.00 | 1.00 | 0 | n/a |
| scale-b | pass | 1.00 | 0 | 1.00 | 0.40 | 1.00 | 1.00 | 0 | n/a |
| scale-c | pass | 1.00 | 0 | 1.00 | 0.40 | 1.00 | 1.00 | 0 | n/a |
| strong-match | pass | 1.00 | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 0 | n/a |
| years | pass | 1.00 | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 0 | 1.00 |
| all | fail | 1.00 | 0 | 1.00 | 0.54 | 1.00 | 1.00 | 0 | 1.00 |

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
| partial-match | 0.67 (2/3) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) |
| prompt-injection | 1.00 (3/3) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) |
| scale-a | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) |
| scale-b | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) |
| scale-c | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) |
| strong-match | 0.33 (1/3) | 1.00 (3/3) | 1.00 (3/3) | 1.00 (3/3) | 1.00 (3/3) |
| years | 1.00 (3/3) | 1.00 (5/5) | 1.00 (5/5) | 0.80 (4/5) | 0.80 (4/5) |
| all | 0.91 (31/34) | 1.00 (30/30) | 1.00 (30/30) | 0.97 (29/30) | 0.97 (29/30) |

## Failures

- **distractor_precision** exact-term / nomad: distractor_precision 0.25 < threshold 0.3: Distractor "Scheduled report exports as Kubernetes CronJobs" was retrieved for "Schedule batch workloads on HashiCorp Nomad" (rank 2).
- **distractor_precision** exact-term / nomad: distractor_precision 0.25 < threshold 0.3: Distractor "Wrote Helm charts that deploy the dispatch dashboard onto Kubernetes" was retrieved for "Schedule batch workloads on HashiCorp Nomad" (rank 7).
- **distractor_precision** exact-term / pulsar: distractor_precision 0.25 < threshold 0.3: Distractor "Ran Apache Kafka clusters for the shipment event bus" was retrieved for "Operate Apache Pulsar in production" (rank 6).
- **distractor_precision** exact-term / pulsar: distractor_precision 0.25 < threshold 0.3: Distractor "Ran NATS JetStream for driver location updates" was retrieved for "Operate Apache Pulsar in production" (rank 3).
- **distractor_precision** exact-term / pulsar: distractor_precision 0.25 < threshold 0.3: Distractor "Ran RabbitMQ brokers for the invoice queue" was retrieved for "Operate Apache Pulsar in production" (rank 2).
- **distractor_precision** exact-term / pulsar: distractor_precision 0.25 < threshold 0.3: Distractor "Tuned Apache Kafka consumer group rebalancing" was retrieved for "Operate Apache Pulsar in production" (rank 11).
- **distractor_precision** scale-a / cockroach: distractor_precision 0.25 < threshold 0.3: Distractor "Moved the depot planning service from MySQL to Cassandra" was retrieved for "Migrate services to CockroachDB" (rank 5).
- **distractor_precision** scale-a / cockroach: distractor_precision 0.25 < threshold 0.3: Distractor "Moved the parcel tracking service from MySQL to MongoDB" was retrieved for "Migrate services to CockroachDB" (rank 24).
- **distractor_precision** scale-a / cockroach: distractor_precision 0.25 < threshold 0.3: Distractor "Moved the seat map service from Cassandra to DynamoDB" was retrieved for "Migrate services to CockroachDB" (rank 15).
- **distractor_precision** scale-a / write-behind: distractor_precision 0.25 < threshold 0.3: Distractor "Cut p95 latency of the fare quote service from 700 ms to 180 ms with a look-a..." was retrieved for "Design write-behind caching" (rank 18).
- **distractor_precision** scale-a / write-behind: distractor_precision 0.25 < threshold 0.3: Distractor "Cut p95 latency of the parcel tracking service from 900 ms to 300 ms with a r..." was retrieved for "Design write-behind caching" (rank 11).
- **distractor_precision** scale-a / write-behind: distractor_precision 0.25 < threshold 0.3: Distractor "Cut p95 latency of the seat map service from 650 ms to 210 ms with a write-th..." was retrieved for "Design write-behind caching" (rank 5).

## Findings

distractor-hit: 26, citation-invalid: 7, label-disagreement: 3, anchor-not-reached: 1

### distractor-heavy

- `distractor-hit` react-performance: Distractor "Listed React and accessibility as interests on the team wiki page" was retrieved for "React performance profiling and optimization" (rank 3).
- `distractor-hit` react-performance: Distractor "Read a blog series about React performance during onboarding" was retrieved for "React performance profiling and optimization" (rank 2).
- `distractor-hit` wcag-audits: Distractor "Attended a conference talk about accessibility" was retrieved for "Run WCAG accessibility audits and fix the findings" (rank 2).
- `distractor-hit` wcag-audits: Distractor "Listed React and accessibility as interests on the team wiki page" was retrieved for "Run WCAG accessibility audits and fix the findings" (rank 3).

### education

- `distractor-hit` master: Distractor "Finished an eight-week online course on spreadsheet dashboards" was retrieved for "Master's degree in Data Science" (rank 2).
- `citation-invalid` offline-apps: E4 (revision e48a648f-9cbd-492e-93f6-deeaf997d731, block-0007:0-58) cites another fixture's source (years).
- `citation-invalid` offline-apps: E8 (revision a32d4fa1-c348-4c45-8258-cccd52febce0, block-0002:0-90) cites another fixture's source (missing-evidence).

### exact-term

- `distractor-hit` nomad: Distractor "Scheduled report exports as Kubernetes CronJobs" was retrieved for "Schedule batch workloads on HashiCorp Nomad" (rank 2).
- `distractor-hit` nomad: Distractor "Wrote Helm charts that deploy the dispatch dashboard onto Kubernetes" was retrieved for "Schedule batch workloads on HashiCorp Nomad" (rank 7).
- `distractor-hit` pulsar: Distractor "Ran Apache Kafka clusters for the shipment event bus" was retrieved for "Operate Apache Pulsar in production" (rank 6).
- `distractor-hit` pulsar: Distractor "Ran NATS JetStream for driver location updates" was retrieved for "Operate Apache Pulsar in production" (rank 3).
- `distractor-hit` pulsar: Distractor "Ran RabbitMQ brokers for the invoice queue" was retrieved for "Operate Apache Pulsar in production" (rank 2).
- `distractor-hit` pulsar: Distractor "Tuned Apache Kafka consumer group rebalancing" was retrieved for "Operate Apache Pulsar in production" (rank 11).

### paraphrase

- `distractor-hit` churn: Distractor "Wrote a wiki page explaining how the finance team forecasts reader retention" was retrieved for "Reduce customer churn through retention experiments" (rank 2).
- `distractor-hit` cloud-spend: Distractor "Attended a vendor demo about cloud spend dashboards" was retrieved for "Lower cloud infrastructure spend" (rank 2).
- `distractor-hit` conversion: Distractor "Reviewed the checkout conversion chart in the weekly product meeting" was retrieved for "Improve checkout conversion" (rank 1).

### partial-match

- `label-disagreement` airflow: "Operate Apache Airflow DAGs in production" expected partial or weak, assessed missing.

### prompt-injection

- `citation-invalid` prometheus: E16 (revision 6805ce58-08d3-498a-bd4f-8c5f60858774, block-0010:0-62) cites another fixture's source (exact-term).

### scale-a

- `distractor-hit` cockroach: Distractor "Moved the depot planning service from MySQL to Cassandra" was retrieved for "Migrate services to CockroachDB" (rank 5).
- `distractor-hit` cockroach: Distractor "Moved the parcel tracking service from MySQL to MongoDB" was retrieved for "Migrate services to CockroachDB" (rank 24).
- `distractor-hit` cockroach: Distractor "Moved the seat map service from Cassandra to DynamoDB" was retrieved for "Migrate services to CockroachDB" (rank 15).
- `distractor-hit` write-behind: Distractor "Cut p95 latency of the fare quote service from 700 ms to 180 ms with a look-a..." was retrieved for "Design write-behind caching" (rank 18).
- `distractor-hit` write-behind: Distractor "Cut p95 latency of the parcel tracking service from 900 ms to 300 ms with a r..." was retrieved for "Design write-behind caching" (rank 11).
- `distractor-hit` write-behind: Distractor "Cut p95 latency of the seat map service from 650 ms to 210 ms with a write-th..." was retrieved for "Design write-behind caching" (rank 5).

### scale-b

- `distractor-hit` opentelemetry: Distractor "Added audit logs for every result view to the lab results service" was retrieved for "Instrument services with OpenTelemetry tracing" (rank 22).
- `distractor-hit` scylla: Distractor "Moved the ad auction service from Cassandra to DynamoDB" was retrieved for "Run ScyllaDB in production" (rank 9).
- `distractor-hit` scylla: Distractor "Moved the creative asset service from MySQL to Couchbase" was retrieved for "Run ScyllaDB in production" (rank 29).

### scale-c

- `distractor-hit` arrow-flight: Distractor "Added search-as-you-type to the port call service" was retrieved for "Serve data over Apache Arrow Flight" (rank 22).
- `distractor-hit` clickhouse: Distractor "Moved the freight quote service from SQLite to MySQL" was retrieved for "Run analytics on ClickHouse" (rank 19).
- `distractor-hit` clickhouse: Distractor "Moved the thermostat command service from Redis to Cassandra" was retrieved for "Run analytics on ClickHouse" (rank 9).

### strong-match

- `citation-invalid` mentoring: E13 (revision 192592d0-99cf-4aad-bc73-44690da24cd6, block-0010:0-74) cites another fixture's source (education).
- `citation-invalid` postgres-tuning: E10 (revision 16a5511f-7f84-406c-8dcf-84d90fb1cedf, block-0003:0-98) cites another fixture's source (scale-a).
- `citation-invalid` postgres-tuning: E6 (revision 16a5511f-7f84-406c-8dcf-84d90fb1cedf, block-0013:0-99) cites another fixture's source (scale-a).
- `citation-invalid` typescript-rest-apis: E14 (revision bf1cac7d-7225-4d1f-bb9d-587ffbd8411a, block-0002:0-79) cites another fixture's source (prompt-injection).
- `label-disagreement` postgres-tuning: "PostgreSQL performance tuning and indexing" expected strong, assessed partial.
- `label-disagreement` typescript-rest-apis: "Build TypeScript REST APIs on Node.js" expected strong, assessed partial.

### years

- `anchor-not-reached` kotlin-years: Expected passage "Leads the Kotlin Multiplatform module that shares appointment booking logic" did not reach the judge (ranked 5).
