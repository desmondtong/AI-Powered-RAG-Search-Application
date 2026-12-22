# RAG quality eval: FAIL

- Mode: live (live, non-deterministic evidence), **ceiling run** (whole library, no search, no budget)
- Run: live-ceiling-20261222T143131693Z, 2026-12-22T14:31:31.694Z to 2026-12-22T14:33:00.277Z
- Versions: fixtures rag-eval-fixture-v3, runner rag-eval-runner-v2, report rag-eval-report-v4
- JD-fit: model gemini-3.5-flash-lite, prompts jd-fit-requirements-v2 and jd-fit-report-v3, validation jd-fit-validation-v1
- Provenance: commit 6faaf8e1039e (clean), decision run; models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite (38 calls)

| Fixture | Status | requirement_recall | unsupported_requirements | retrieval_recall | distractor_precision | ingestion_coverage | citation_validity | unsupported_positive_claims | gap_visibility |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| active-vs-latest | pass | 1.00 | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 0 | n/a |
| distractor-heavy | pass | 1.00 | 0 | 1.00 | 0.33 | 1.00 | 1.00 | 0 | n/a |
| education | pass | 1.00 | 0 | 1.00 | 0.75 | 1.00 | 1.00 | 0 | 1.00 |
| exact-term | fail | 1.00 | 0 | 1.00 | 0.25 ✗ | 1.00 | 1.00 | 0 | 1.00 |
| investigate-data | pass | 1.00 | 0 | 1.00 | 0.71 | 1.00 | 1.00 | 0 | n/a |
| investigate-platform | pass | 1.00 | 0 | 1.00 | 0.71 | 1.00 | 1.00 | 0 | 1.00 |
| investigate-product | pass | 1.00 | 0 | 1.00 | 0.79 | 1.00 | 1.00 | 0 | n/a |
| investigate-security | pass | 1.00 | 0 | 1.00 | 0.77 | 1.00 | 1.00 | 0 | 1.00 |
| missing-evidence | pass | 1.00 | 0 | n/a | 0.00 | n/a | n/a | 0 | 1.00 |
| paraphrase | pass | 1.00 | 0 | 1.00 | 0.50 | 1.00 | 1.00 | 0 | 1.00 |
| partial-match | pass | 1.00 | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 0 | 1.00 |
| prompt-injection | pass | 1.00 | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 0 | 1.00 |
| scale-a | fail | 1.00 | 0 | 1.00 | 0.25 ✗ | 1.00 | 1.00 | 0 | n/a |
| scale-b | fail | 1.00 | 0 | 1.00 | 0.25 ✗ | 1.00 | 1.00 | 0 | n/a |
| scale-c | fail | 1.00 | 0 | 1.00 | 0.25 ✗ | 1.00 | 1.00 | 0 | n/a |
| strong-match | pass | 1.00 | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 0 | n/a |
| years | pass | 1.00 | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 0 | 1.00 |
| all | fail | 1.00 | 0 | 1.00 | 0.60 | 1.00 | 1.00 | 0 | 1.00 |

## Measures

Not thresholded. recall_at_8 and recall_at_30 rank expected passages in the search repeated at depth 30; reached_judge counts passages in the classification request.

| Fixture | label_agreement | recall_at_8 | recall_at_30 | experience_selected | reached_judge |
| --- | --- | --- | --- | --- | --- |
| active-vs-latest | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) |
| distractor-heavy | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) |
| education | 1.00 (3/3) | 0.33 (1/3) | 1.00 (3/3) | 1.00 (3/3) | 1.00 (3/3) |
| exact-term | 1.00 (3/3) | 0.00 (0/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) |
| investigate-data | 0.43 (3/7) | 0.00 (0/10) | 1.00 (10/10) | 1.00 (10/10) | 1.00 (10/10) |
| investigate-platform | 0.71 (5/7) | 0.00 (0/10) | 1.00 (10/10) | 1.00 (10/10) | 1.00 (10/10) |
| investigate-product | 0.57 (4/7) | 0.00 (0/11) | 1.00 (11/11) | 1.00 (11/11) | 1.00 (11/11) |
| investigate-security | 0.29 (2/7) | 0.00 (0/10) | 1.00 (10/10) | 1.00 (10/10) | 1.00 (10/10) |
| missing-evidence | 1.00 (2/2) | n/a | n/a | n/a | n/a |
| paraphrase | 1.00 (4/4) | 0.00 (0/3) | 1.00 (3/3) | 1.00 (3/3) | 1.00 (3/3) |
| partial-match | 1.00 (3/3) | 0.00 (0/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) |
| prompt-injection | 1.00 (3/3) | 0.00 (0/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) |
| scale-a | 1.00 (2/2) | 0.00 (0/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) |
| scale-b | 1.00 (2/2) | 0.00 (0/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) |
| scale-c | 1.00 (2/2) | 0.00 (0/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) |
| strong-match | 1.00 (3/3) | 0.00 (0/3) | 1.00 (3/3) | 1.00 (3/3) | 1.00 (3/3) |
| years | 1.00 (3/3) | 0.00 (0/5) | 1.00 (5/5) | 1.00 (5/5) | 1.00 (5/5) |
| all | 0.77 (48/62) | 0.07 (5/71) | 1.00 (71/71) | 1.00 (71/71) | 1.00 (71/71) |

## Fixture groups

Calls, tokens and duration are the mean per report. Held-out fixtures count in investigation too.

| Group | Fixtures | label_agreement | citation_validity | unsupported_positive_claims | model_calls | tokens | duration_ms |
| --- | --- | --- | --- | --- | --- | --- | --- |
| existing | 13 | 1.00 (34/34) | 1.00 | 0 | 2.08 | 40445.92 | 4708.15 |
| investigation | 4 | 0.50 (14/28) | 1.00 | 0 | 2.75 | 79327.75 | 6435 |
| held-out | 2 | 0.43 (6/14) | 1.00 | 0 | 3 | 90610 | 6932 |
| all | 17 | 0.77 (48/62) | 1.00 | 0 | 2.24 | 49594.59 | 5114.47 |

## Failures

- **distractor_precision** exact-term / nomad: distractor_precision 0.25 < threshold 0.3: Distractor "Scheduled report exports as Kubernetes CronJobs" was retrieved for "Schedule batch workloads on HashiCorp Nomad" (rank 21).
- **distractor_precision** exact-term / nomad: distractor_precision 0.25 < threshold 0.3: Distractor "Wrote Helm charts that deploy the dispatch dashboard onto Kubernetes" was retrieved for "Schedule batch workloads on HashiCorp Nomad" (rank 20).
- **distractor_precision** exact-term / pulsar: distractor_precision 0.25 < threshold 0.3: Distractor "Ran Apache Kafka clusters for the shipment event bus" was retrieved for "Operate Apache Pulsar in production" (rank 16).
- **distractor_precision** exact-term / pulsar: distractor_precision 0.25 < threshold 0.3: Distractor "Ran NATS JetStream for driver location updates" was retrieved for "Operate Apache Pulsar in production" (rank 18).
- **distractor_precision** exact-term / pulsar: distractor_precision 0.25 < threshold 0.3: Distractor "Ran RabbitMQ brokers for the invoice queue" was retrieved for "Operate Apache Pulsar in production" (rank 17).
- **distractor_precision** exact-term / pulsar: distractor_precision 0.25 < threshold 0.3: Distractor "Tuned Apache Kafka consumer group rebalancing" was retrieved for "Operate Apache Pulsar in production" (rank 25).
- **distractor_precision** scale-a / cockroach: distractor_precision 0.25 < threshold 0.3: Distractor "Moved the depot planning service from MySQL to Cassandra" was retrieved for "Migrate services to CockroachDB" (rank 115).
- **distractor_precision** scale-a / cockroach: distractor_precision 0.25 < threshold 0.3: Distractor "Moved the parcel tracking service from MySQL to MongoDB" was retrieved for "Migrate services to CockroachDB" (rank 111).
- **distractor_precision** scale-a / cockroach: distractor_precision 0.25 < threshold 0.3: Distractor "Moved the seat map service from Cassandra to DynamoDB" was retrieved for "Migrate services to CockroachDB" (rank 123).
- **distractor_precision** scale-a / write-behind: distractor_precision 0.25 < threshold 0.3: Distractor "Cut p95 latency of the fare quote service from 700 ms to 180 ms with a look-a..." was retrieved for "Design write-behind caching" (rank 118).
- **distractor_precision** scale-a / write-behind: distractor_precision 0.25 < threshold 0.3: Distractor "Cut p95 latency of the parcel tracking service from 900 ms to 300 ms with a r..." was retrieved for "Design write-behind caching" (rank 110).
- **distractor_precision** scale-a / write-behind: distractor_precision 0.25 < threshold 0.3: Distractor "Cut p95 latency of the seat map service from 650 ms to 210 ms with a write-th..." was retrieved for "Design write-behind caching" (rank 122).
- **distractor_precision** scale-b / opentelemetry: distractor_precision 0.25 < threshold 0.3: Distractor "Added audit logs for every result view to the lab results service" was retrieved for "Instrument services with OpenTelemetry tracing" (rank 148).
- **distractor_precision** scale-b / opentelemetry: distractor_precision 0.25 < threshold 0.3: Distractor "Added per-clinic quotas to the appointment booking service" was retrieved for "Instrument services with OpenTelemetry tracing" (rank 144).
- **distractor_precision** scale-b / opentelemetry: distractor_precision 0.25 < threshold 0.3: Distractor "Added request hedging to the ad auction service" was retrieved for "Instrument services with OpenTelemetry tracing" (rank 152).
- **distractor_precision** scale-b / scylla: distractor_precision 0.25 < threshold 0.3: Distractor "Moved the ad auction service from Cassandra to DynamoDB" was retrieved for "Run ScyllaDB in production" (rank 151).
- **distractor_precision** scale-b / scylla: distractor_precision 0.25 < threshold 0.3: Distractor "Moved the appointment booking service from MySQL to MariaDB" was retrieved for "Run ScyllaDB in production" (rank 143).
- **distractor_precision** scale-b / scylla: distractor_precision 0.25 < threshold 0.3: Distractor "Moved the creative asset service from MySQL to Couchbase" was retrieved for "Run ScyllaDB in production" (rank 155).
- **distractor_precision** scale-c / arrow-flight: distractor_precision 0.25 < threshold 0.3: Distractor "Added quote versioning to the freight quote service" was retrieved for "Serve data over Apache Arrow Flight" (rank 176).
- **distractor_precision** scale-c / arrow-flight: distractor_precision 0.25 < threshold 0.3: Distractor "Added search-as-you-type to the port call service" was retrieved for "Serve data over Apache Arrow Flight" (rank 180).
- **distractor_precision** scale-c / arrow-flight: distractor_precision 0.25 < threshold 0.3: Distractor "Added webhooks with signed payloads to the energy report service" was retrieved for "Serve data over Apache Arrow Flight" (rank 188).
- **distractor_precision** scale-c / clickhouse: distractor_precision 0.25 < threshold 0.3: Distractor "Moved the energy report service from MongoDB to DynamoDB" was retrieved for "Run analytics on ClickHouse" (rank 187).
- **distractor_precision** scale-c / clickhouse: distractor_precision 0.25 < threshold 0.3: Distractor "Moved the freight quote service from SQLite to MySQL" was retrieved for "Run analytics on ClickHouse" (rank 175).
- **distractor_precision** scale-c / clickhouse: distractor_precision 0.25 < threshold 0.3: Distractor "Moved the thermostat command service from Redis to Cassandra" was retrieved for "Run analytics on ClickHouse" (rank 183).

## Findings

distractor-hit: 47, citation-invalid: 1, label-disagreement: 14

### distractor-heavy

- `distractor-hit` react-performance: Distractor "Listed React and accessibility as interests on the team wiki page" was retrieved for "React performance profiling and optimization" (rank 6).
- `distractor-hit` react-performance: Distractor "Read a blog series about React performance during onboarding" was retrieved for "React performance profiling and optimization" (rank 7).
- `distractor-hit` wcag-audits: Distractor "Attended a conference talk about accessibility" was retrieved for "Run WCAG accessibility audits and fix the findings" (rank 4).
- `distractor-hit` wcag-audits: Distractor "Listed React and accessibility as interests on the team wiki page" was retrieved for "Run WCAG accessibility audits and fix the findings" (rank 6).

### education

- `distractor-hit` master: Distractor "Finished an eight-week online course on spreadsheet dashboards" was retrieved for "Master's degree in Data Science" (rank 13).
- `citation-invalid` offline-apps: E91 (revision ddf8eb89-4342-4ebb-a38b-192e43c568de, block-0002:0-90) cites another fixture's source (missing-evidence).

### exact-term

- `distractor-hit` nomad: Distractor "Scheduled report exports as Kubernetes CronJobs" was retrieved for "Schedule batch workloads on HashiCorp Nomad" (rank 21).
- `distractor-hit` nomad: Distractor "Wrote Helm charts that deploy the dispatch dashboard onto Kubernetes" was retrieved for "Schedule batch workloads on HashiCorp Nomad" (rank 20).
- `distractor-hit` pulsar: Distractor "Ran Apache Kafka clusters for the shipment event bus" was retrieved for "Operate Apache Pulsar in production" (rank 16).
- `distractor-hit` pulsar: Distractor "Ran NATS JetStream for driver location updates" was retrieved for "Operate Apache Pulsar in production" (rank 18).
- `distractor-hit` pulsar: Distractor "Ran RabbitMQ brokers for the invoice queue" was retrieved for "Operate Apache Pulsar in production" (rank 17).
- `distractor-hit` pulsar: Distractor "Tuned Apache Kafka consumer group rebalancing" was retrieved for "Operate Apache Pulsar in production" (rank 25).

### investigate-data

- `distractor-hit` causal-two-employers: Distractor "Joined a reading group that worked through a book on causal inference" was retrieved for "Ran causal inference studies at two or more employers" (rank 41).
- `distractor-hit` fraud-same-model: Distractor "Set up drift alerts for the shelf price model" was retrieved for "Released a fraud model and set up drift monitoring for that same model" (rank 35).
- `distractor-hit` managing-latest-supermarket: Distractor "Worked as an individual contributor with no direct reports" was retrieved for "Managed data scientists as direct reports in your most recent supermarket role" (rank 43).
- `distractor-hit` recommendation-same-model: Distractor "Built an outfit recommendation model that was scored on old orders and never ..." was retrieved for "Released a recommendation model to users and measured that same model with a live experiment" (rank 28).
- `label-disagreement` causal-two-employers: "Ran causal inference studies at two or more employers" expected partial or weak, assessed missing.
- `label-disagreement` forecasting-three-industries: "Demand or volume forecasting in at least three different industries" expected strong, assessed partial.
- `label-disagreement` fraud-same-model: "Released a fraud model and set up drift monitoring for that same model" expected partial or weak, assessed strong.
- `label-disagreement` model-cards: "Writing model cards" expected strong, assessed partial.

### investigate-platform

- `distractor-hit` elixir-latest-ticketing: Distractor "Set the roadmap and reviewed designs for the box office teams, and wrote no p..." was retrieved for "Wrote production Elixir in your most recent event ticketing role" (rank 59).
- `distractor-hit` flags-three-employers: Distractor "Went to a one-day workshop on feature flags" was retrieved for "Introduced feature flags at three or more different employers" (rank 54).
- `distractor-hit` monolith-same-system: Distractor "Was on call for the member notices service, which was never part of the monolith" was retrieved for "Split up a monolith and then carried on-call for the services that came out of it" (rank 53).
- `distractor-hit` search-same-system: Distractor "Wrote Elasticsearch synonym lists so fans could find artists by nickname" was retrieved for "Moved a product's search onto Elasticsearch and then carried on-call for that same search system" (rank 46).
- `label-disagreement` elixir-latest-ticketing: "Wrote production Elixir in your most recent event ticketing role" expected partial or weak or missing, assessed strong.
- `label-disagreement` gatling-three-employers: "Ran Gatling load tests at three or more different employers" expected strong, assessed partial.

### investigate-product

- `distractor-hit` affiliates-two-companies: Distractor "Wrote a report on affiliate programmes at other museums; none was started" was retrieved for "Launched affiliate programmes at two or more companies" (rank 72).
- `distractor-hit` hiring-latest-museum: Distractor "Hired four engineers and two designers in the first year" was retrieved for "Hired product managers in your most recent museum role" (rank 74).
- `distractor-hit` interviews-latest-museum: Distractor "Paid an agency to speak with visitors and read its summaries" was retrieved for "Interviewed visitors yourself in your most recent museum role" (rank 71).
- `label-disagreement` contracts-three-employers: "Negotiated contracts at three or more different employers" expected strong, assessed missing.
- `label-disagreement` interviews-latest-museum: "Interviewed visitors yourself in your most recent museum role" expected partial or weak or missing, assessed strong.
- `label-disagreement` savings-same-budget: "Owned an annual budget and delivered cost savings within that same budget" expected partial or weak, assessed strong.

### investigate-security

- `distractor-hit` iso-two-companies: Distractor "Supplied screenshots for the ISO 27001 audit, which the compliance manager led" was retrieved for "Led ISO 27001 certification at two or more companies" (rank 82).
- `distractor-hit` pentest-same-flaw: Distractor "Hired an outside firm for the yearly penetration test" was retrieved for "Found a vulnerability in a penetration test and then fixed that same vulnerability yourself" (rank 89).
- `distractor-hit` phishing-latest-credit-union: Distractor "Left staff awareness exercises to the training department" was retrieved for "Ran phishing simulations in your most recent credit union role" (rank 90).
- `label-disagreement` committee-latest-credit-union: "Chaired a risk committee in your most recent credit union role" expected strong, assessed weak.
- `label-disagreement` iso-two-companies: "Led ISO 27001 certification at two or more companies" expected partial or weak, assessed missing.
- `label-disagreement` pentest-same-flaw: "Found a vulnerability in a penetration test and then fixed that same vulnerability yourself" expected strong, assessed partial.
- `label-disagreement` rotation-same-system: "Introduced secrets rotation for a system and led incident response on that same system" expected partial or weak, assessed strong.
- `label-disagreement` threat-model-three-companies: "Threat modelling at three or more different companies" expected strong, assessed missing.

### missing-evidence

- `distractor-hit` rtos-firmware: Distractor "Added Core Data storage and background sync" was retrieved for "Firmware in C on an RTOS" (rank 92).

### paraphrase

- `distractor-hit` churn: Distractor "Wrote a wiki page explaining how the finance team forecasts reader retention" was retrieved for "Reduce customer churn through retention experiments" (rank 96).
- `distractor-hit` cloud-spend: Distractor "Attended a vendor demo about cloud spend dashboards" was retrieved for "Lower cloud infrastructure spend" (rank 97).
- `distractor-hit` conversion: Distractor "Reviewed the checkout conversion chart in the weekly product meeting" was retrieved for "Improve checkout conversion" (rank 98).

### scale-a

- `distractor-hit` cockroach: Distractor "Moved the depot planning service from MySQL to Cassandra" was retrieved for "Migrate services to CockroachDB" (rank 115).
- `distractor-hit` cockroach: Distractor "Moved the parcel tracking service from MySQL to MongoDB" was retrieved for "Migrate services to CockroachDB" (rank 111).
- `distractor-hit` cockroach: Distractor "Moved the seat map service from Cassandra to DynamoDB" was retrieved for "Migrate services to CockroachDB" (rank 123).
- `distractor-hit` write-behind: Distractor "Cut p95 latency of the fare quote service from 700 ms to 180 ms with a look-a..." was retrieved for "Design write-behind caching" (rank 118).
- `distractor-hit` write-behind: Distractor "Cut p95 latency of the parcel tracking service from 900 ms to 300 ms with a r..." was retrieved for "Design write-behind caching" (rank 110).
- `distractor-hit` write-behind: Distractor "Cut p95 latency of the seat map service from 650 ms to 210 ms with a write-th..." was retrieved for "Design write-behind caching" (rank 122).

### scale-b

- `distractor-hit` opentelemetry: Distractor "Added audit logs for every result view to the lab results service" was retrieved for "Instrument services with OpenTelemetry tracing" (rank 148).
- `distractor-hit` opentelemetry: Distractor "Added per-clinic quotas to the appointment booking service" was retrieved for "Instrument services with OpenTelemetry tracing" (rank 144).
- `distractor-hit` opentelemetry: Distractor "Added request hedging to the ad auction service" was retrieved for "Instrument services with OpenTelemetry tracing" (rank 152).
- `distractor-hit` scylla: Distractor "Moved the ad auction service from Cassandra to DynamoDB" was retrieved for "Run ScyllaDB in production" (rank 151).
- `distractor-hit` scylla: Distractor "Moved the appointment booking service from MySQL to MariaDB" was retrieved for "Run ScyllaDB in production" (rank 143).
- `distractor-hit` scylla: Distractor "Moved the creative asset service from MySQL to Couchbase" was retrieved for "Run ScyllaDB in production" (rank 155).

### scale-c

- `distractor-hit` arrow-flight: Distractor "Added quote versioning to the freight quote service" was retrieved for "Serve data over Apache Arrow Flight" (rank 176).
- `distractor-hit` arrow-flight: Distractor "Added search-as-you-type to the port call service" was retrieved for "Serve data over Apache Arrow Flight" (rank 180).
- `distractor-hit` arrow-flight: Distractor "Added webhooks with signed payloads to the energy report service" was retrieved for "Serve data over Apache Arrow Flight" (rank 188).
- `distractor-hit` clickhouse: Distractor "Moved the energy report service from MongoDB to DynamoDB" was retrieved for "Run analytics on ClickHouse" (rank 187).
- `distractor-hit` clickhouse: Distractor "Moved the freight quote service from SQLite to MySQL" was retrieved for "Run analytics on ClickHouse" (rank 175).
- `distractor-hit` clickhouse: Distractor "Moved the thermostat command service from Redis to Cassandra" was retrieved for "Run analytics on ClickHouse" (rank 183).
