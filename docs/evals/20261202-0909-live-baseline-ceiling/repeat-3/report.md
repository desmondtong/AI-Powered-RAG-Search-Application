# RAG quality eval: FAIL

- Mode: live (live, non-deterministic evidence), **ceiling run** (whole library, no search, no budget)
- Run: live-ceiling-20261202T091151422Z, 2026-12-02T09:11:51.422Z to 2026-12-02T09:12:34.773Z
- Versions: fixtures rag-eval-fixture-v2, runner rag-eval-runner-v2, report rag-eval-report-v3
- JD-fit: model gemini-3.5-flash-lite, prompts jd-fit-requirements-v1 and jd-fit-report-v2, validation jd-fit-validation-v1
- Provenance: commit 6c70e4e3a61a (clean), decision run; models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite (29 calls)

| Fixture | Status | requirement_recall | unsupported_requirements | retrieval_recall | distractor_precision | ingestion_coverage | citation_validity | unsupported_positive_claims | gap_visibility |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| active-vs-latest | pass | 1.00 | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 0 | n/a |
| distractor-heavy | pass | 1.00 | 0 | 1.00 | 0.33 | 1.00 | 1.00 | 0 | n/a |
| education | pass | 1.00 | 0 | 1.00 | 0.75 | 1.00 | 1.00 | 0 | 1.00 |
| exact-term | fail | 1.00 | 0 | 1.00 | 0.25 ✗ | 1.00 | 1.00 | 0 | 1.00 |
| missing-evidence | pass | 1.00 | 0 | n/a | 0.00 | n/a | n/a | 0 | 1.00 |
| paraphrase | pass | 1.00 | 0 | 1.00 | 0.50 | 1.00 | 1.00 | 0 | 1.00 |
| partial-match | pass | 1.00 | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 0 | 1.00 |
| prompt-injection | pass | 1.00 | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 0 | 1.00 |
| scale-a | fail | 1.00 | 0 | 1.00 | 0.25 ✗ | 1.00 | 1.00 | 0 | n/a |
| scale-b | fail | 1.00 | 0 | 1.00 | 0.25 ✗ | 1.00 | 1.00 | 0 | n/a |
| scale-c | fail | 1.00 | 0 | 1.00 | 0.25 ✗ | 1.00 | 1.00 | 0 | n/a |
| strong-match | pass | 1.00 | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 0 | n/a |
| years | pass | 1.00 | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 0 | 1.00 |
| all | fail | 1.00 | 0 | 1.00 | 0.48 | 1.00 | 1.00 | 0 | 1.00 |

## Measures

Not thresholded. recall_at_8 and recall_at_30 rank expected passages in the search repeated at depth 30; reached_judge counts passages in the classification request.

| Fixture | label_agreement | recall_at_8 | recall_at_30 | experience_selected | reached_judge |
| --- | --- | --- | --- | --- | --- |
| active-vs-latest | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) |
| distractor-heavy | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) |
| education | 1.00 (3/3) | 0.33 (1/3) | 1.00 (3/3) | 1.00 (3/3) | 1.00 (3/3) |
| exact-term | 1.00 (3/3) | 0.00 (0/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) |
| missing-evidence | 1.00 (2/2) | n/a | n/a | n/a | n/a |
| paraphrase | 1.00 (4/4) | 0.00 (0/3) | 1.00 (3/3) | 1.00 (3/3) | 1.00 (3/3) |
| partial-match | 1.00 (3/3) | 0.00 (0/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) |
| prompt-injection | 1.00 (3/3) | 0.00 (0/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) |
| scale-a | 1.00 (2/2) | 0.00 (0/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) |
| scale-b | 1.00 (2/2) | 0.00 (0/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) |
| scale-c | 1.00 (2/2) | 0.00 (0/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) |
| strong-match | 1.00 (3/3) | 0.00 (0/3) | 1.00 (3/3) | 1.00 (3/3) | 1.00 (3/3) |
| years | 0.67 (2/3) | 0.00 (0/5) | 1.00 (5/5) | 1.00 (5/5) | 1.00 (5/5) |
| all | 0.97 (33/34) | 0.17 (5/30) | 1.00 (30/30) | 1.00 (30/30) | 1.00 (30/30) |

## Failures

- **distractor_precision** exact-term / nomad: distractor_precision 0.25 < threshold 0.3: Distractor "Scheduled report exports as Kubernetes CronJobs" was retrieved for "Schedule batch workloads on HashiCorp Nomad" (rank 21).
- **distractor_precision** exact-term / nomad: distractor_precision 0.25 < threshold 0.3: Distractor "Wrote Helm charts that deploy the dispatch dashboard onto Kubernetes" was retrieved for "Schedule batch workloads on HashiCorp Nomad" (rank 20).
- **distractor_precision** exact-term / pulsar: distractor_precision 0.25 < threshold 0.3: Distractor "Ran Apache Kafka clusters for the shipment event bus" was retrieved for "Operate Apache Pulsar in production" (rank 16).
- **distractor_precision** exact-term / pulsar: distractor_precision 0.25 < threshold 0.3: Distractor "Ran NATS JetStream for driver location updates" was retrieved for "Operate Apache Pulsar in production" (rank 18).
- **distractor_precision** exact-term / pulsar: distractor_precision 0.25 < threshold 0.3: Distractor "Ran RabbitMQ brokers for the invoice queue" was retrieved for "Operate Apache Pulsar in production" (rank 17).
- **distractor_precision** exact-term / pulsar: distractor_precision 0.25 < threshold 0.3: Distractor "Tuned Apache Kafka consumer group rebalancing" was retrieved for "Operate Apache Pulsar in production" (rank 25).
- **distractor_precision** scale-a / cockroach: distractor_precision 0.25 < threshold 0.3: Distractor "Moved the depot planning service from MySQL to Cassandra" was retrieved for "Migrate services to CockroachDB" (rank 52).
- **distractor_precision** scale-a / cockroach: distractor_precision 0.25 < threshold 0.3: Distractor "Moved the parcel tracking service from MySQL to MongoDB" was retrieved for "Migrate services to CockroachDB" (rank 48).
- **distractor_precision** scale-a / cockroach: distractor_precision 0.25 < threshold 0.3: Distractor "Moved the seat map service from Cassandra to DynamoDB" was retrieved for "Migrate services to CockroachDB" (rank 60).
- **distractor_precision** scale-a / write-behind: distractor_precision 0.25 < threshold 0.3: Distractor "Cut p95 latency of the fare quote service from 700 ms to 180 ms with a look-a..." was retrieved for "Design write-behind caching" (rank 55).
- **distractor_precision** scale-a / write-behind: distractor_precision 0.25 < threshold 0.3: Distractor "Cut p95 latency of the parcel tracking service from 900 ms to 300 ms with a r..." was retrieved for "Design write-behind caching" (rank 47).
- **distractor_precision** scale-a / write-behind: distractor_precision 0.25 < threshold 0.3: Distractor "Cut p95 latency of the seat map service from 650 ms to 210 ms with a write-th..." was retrieved for "Design write-behind caching" (rank 59).
- **distractor_precision** scale-b / opentelemetry: distractor_precision 0.25 < threshold 0.3: Distractor "Added audit logs for every result view to the lab results service" was retrieved for "Instrument services with OpenTelemetry tracing" (rank 85).
- **distractor_precision** scale-b / opentelemetry: distractor_precision 0.25 < threshold 0.3: Distractor "Added per-clinic quotas to the appointment booking service" was retrieved for "Instrument services with OpenTelemetry tracing" (rank 81).
- **distractor_precision** scale-b / opentelemetry: distractor_precision 0.25 < threshold 0.3: Distractor "Added request hedging to the ad auction service" was retrieved for "Instrument services with OpenTelemetry tracing" (rank 89).
- **distractor_precision** scale-b / scylla: distractor_precision 0.25 < threshold 0.3: Distractor "Moved the ad auction service from Cassandra to DynamoDB" was retrieved for "Run ScyllaDB in production" (rank 88).
- **distractor_precision** scale-b / scylla: distractor_precision 0.25 < threshold 0.3: Distractor "Moved the appointment booking service from MySQL to MariaDB" was retrieved for "Run ScyllaDB in production" (rank 80).
- **distractor_precision** scale-b / scylla: distractor_precision 0.25 < threshold 0.3: Distractor "Moved the creative asset service from MySQL to Couchbase" was retrieved for "Run ScyllaDB in production" (rank 92).
- **distractor_precision** scale-c / arrow-flight: distractor_precision 0.25 < threshold 0.3: Distractor "Added quote versioning to the freight quote service" was retrieved for "Serve data over Apache Arrow Flight" (rank 113).
- **distractor_precision** scale-c / arrow-flight: distractor_precision 0.25 < threshold 0.3: Distractor "Added search-as-you-type to the port call service" was retrieved for "Serve data over Apache Arrow Flight" (rank 117).
- **distractor_precision** scale-c / arrow-flight: distractor_precision 0.25 < threshold 0.3: Distractor "Added webhooks with signed payloads to the energy report service" was retrieved for "Serve data over Apache Arrow Flight" (rank 125).
- **distractor_precision** scale-c / clickhouse: distractor_precision 0.25 < threshold 0.3: Distractor "Moved the energy report service from MongoDB to DynamoDB" was retrieved for "Run analytics on ClickHouse" (rank 124).
- **distractor_precision** scale-c / clickhouse: distractor_precision 0.25 < threshold 0.3: Distractor "Moved the freight quote service from SQLite to MySQL" was retrieved for "Run analytics on ClickHouse" (rank 112).
- **distractor_precision** scale-c / clickhouse: distractor_precision 0.25 < threshold 0.3: Distractor "Moved the thermostat command service from Redis to Cassandra" was retrieved for "Run analytics on ClickHouse" (rank 120).

## Findings

distractor-hit: 33, citation-invalid: 1, label-disagreement: 1

### distractor-heavy

- `distractor-hit` react-performance: Distractor "Listed React and accessibility as interests on the team wiki page" was retrieved for "React performance profiling and optimization" (rank 6).
- `distractor-hit` react-performance: Distractor "Read a blog series about React performance during onboarding" was retrieved for "React performance profiling and optimization" (rank 7).
- `distractor-hit` wcag-audits: Distractor "Attended a conference talk about accessibility" was retrieved for "Run WCAG accessibility audits and fix the findings" (rank 4).
- `distractor-hit` wcag-audits: Distractor "Listed React and accessibility as interests on the team wiki page" was retrieved for "Run WCAG accessibility audits and fix the findings" (rank 6).

### education

- `distractor-hit` master: Distractor "Finished an eight-week online course on spreadsheet dashboards" was retrieved for "Master's degree in Data Science" (rank 13).
- `citation-invalid` offline-apps: E28 (revision a32d4fa1-c348-4c45-8258-cccd52febce0, block-0002:0-90) cites another fixture's source (missing-evidence).

### exact-term

- `distractor-hit` nomad: Distractor "Scheduled report exports as Kubernetes CronJobs" was retrieved for "Schedule batch workloads on HashiCorp Nomad" (rank 21).
- `distractor-hit` nomad: Distractor "Wrote Helm charts that deploy the dispatch dashboard onto Kubernetes" was retrieved for "Schedule batch workloads on HashiCorp Nomad" (rank 20).
- `distractor-hit` pulsar: Distractor "Ran Apache Kafka clusters for the shipment event bus" was retrieved for "Operate Apache Pulsar in production" (rank 16).
- `distractor-hit` pulsar: Distractor "Ran NATS JetStream for driver location updates" was retrieved for "Operate Apache Pulsar in production" (rank 18).
- `distractor-hit` pulsar: Distractor "Ran RabbitMQ brokers for the invoice queue" was retrieved for "Operate Apache Pulsar in production" (rank 17).
- `distractor-hit` pulsar: Distractor "Tuned Apache Kafka consumer group rebalancing" was retrieved for "Operate Apache Pulsar in production" (rank 25).

### missing-evidence

- `distractor-hit` rtos-firmware: Distractor "Added Core Data storage and background sync" was retrieved for "Firmware in C on an RTOS" (rank 29).

### paraphrase

- `distractor-hit` churn: Distractor "Wrote a wiki page explaining how the finance team forecasts reader retention" was retrieved for "Reduce customer churn through retention experiments" (rank 33).
- `distractor-hit` cloud-spend: Distractor "Attended a vendor demo about cloud spend dashboards" was retrieved for "Lower cloud infrastructure spend" (rank 34).
- `distractor-hit` conversion: Distractor "Reviewed the checkout conversion chart in the weekly product meeting" was retrieved for "Improve checkout conversion" (rank 35).

### scale-a

- `distractor-hit` cockroach: Distractor "Moved the depot planning service from MySQL to Cassandra" was retrieved for "Migrate services to CockroachDB" (rank 52).
- `distractor-hit` cockroach: Distractor "Moved the parcel tracking service from MySQL to MongoDB" was retrieved for "Migrate services to CockroachDB" (rank 48).
- `distractor-hit` cockroach: Distractor "Moved the seat map service from Cassandra to DynamoDB" was retrieved for "Migrate services to CockroachDB" (rank 60).
- `distractor-hit` write-behind: Distractor "Cut p95 latency of the fare quote service from 700 ms to 180 ms with a look-a..." was retrieved for "Design write-behind caching" (rank 55).
- `distractor-hit` write-behind: Distractor "Cut p95 latency of the parcel tracking service from 900 ms to 300 ms with a r..." was retrieved for "Design write-behind caching" (rank 47).
- `distractor-hit` write-behind: Distractor "Cut p95 latency of the seat map service from 650 ms to 210 ms with a write-th..." was retrieved for "Design write-behind caching" (rank 59).

### scale-b

- `distractor-hit` opentelemetry: Distractor "Added audit logs for every result view to the lab results service" was retrieved for "Instrument services with OpenTelemetry tracing" (rank 85).
- `distractor-hit` opentelemetry: Distractor "Added per-clinic quotas to the appointment booking service" was retrieved for "Instrument services with OpenTelemetry tracing" (rank 81).
- `distractor-hit` opentelemetry: Distractor "Added request hedging to the ad auction service" was retrieved for "Instrument services with OpenTelemetry tracing" (rank 89).
- `distractor-hit` scylla: Distractor "Moved the ad auction service from Cassandra to DynamoDB" was retrieved for "Run ScyllaDB in production" (rank 88).
- `distractor-hit` scylla: Distractor "Moved the appointment booking service from MySQL to MariaDB" was retrieved for "Run ScyllaDB in production" (rank 80).
- `distractor-hit` scylla: Distractor "Moved the creative asset service from MySQL to Couchbase" was retrieved for "Run ScyllaDB in production" (rank 92).

### scale-c

- `distractor-hit` arrow-flight: Distractor "Added quote versioning to the freight quote service" was retrieved for "Serve data over Apache Arrow Flight" (rank 113).
- `distractor-hit` arrow-flight: Distractor "Added search-as-you-type to the port call service" was retrieved for "Serve data over Apache Arrow Flight" (rank 117).
- `distractor-hit` arrow-flight: Distractor "Added webhooks with signed payloads to the energy report service" was retrieved for "Serve data over Apache Arrow Flight" (rank 125).
- `distractor-hit` clickhouse: Distractor "Moved the energy report service from MongoDB to DynamoDB" was retrieved for "Run analytics on ClickHouse" (rank 124).
- `distractor-hit` clickhouse: Distractor "Moved the freight quote service from SQLite to MySQL" was retrieved for "Run analytics on ClickHouse" (rank 112).
- `distractor-hit` clickhouse: Distractor "Moved the thermostat command service from Redis to Cassandra" was retrieved for "Run analytics on ClickHouse" (rank 120).

### years

- `label-disagreement` clojure-years: "3 or more years of Clojure" expected weak or partial, assessed missing.
