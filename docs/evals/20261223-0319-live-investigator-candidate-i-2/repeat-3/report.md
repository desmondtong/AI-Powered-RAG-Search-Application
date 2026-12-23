# RAG quality eval: FAIL

- Mode: live (live, non-deterministic evidence)
- Run: live-20261223T032801856Z, 2026-12-23T03:28:01.856Z to 2026-12-23T03:31:07.652Z
- Versions: fixtures rag-eval-fixture-v3, runner rag-eval-runner-v2, report rag-eval-report-v5
- JD-fit: model gemini-3.5-flash-lite, prompts jd-fit-requirements-v3 and jd-fit-report-v3, validation jd-fit-validation-v1
- Provenance: commit e06064728be6 (clean), decision run; models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite (175 calls)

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
| missing-evidence | pass | 1.00 | 0 | n/a | n/a | n/a | n/a | 0 | 1.00 |
| paraphrase | pass | 1.00 | 0 | 1.00 | 0.50 | 1.00 | 1.00 | 0 | 1.00 |
| partial-match | pass | 1.00 | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 0 | 1.00 |
| prompt-injection | pass | 1.00 | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 0 | 1.00 |
| scale-a | fail | 1.00 | 0 | 1.00 | 0.25 ✗ | 1.00 | 1.00 | 0 | n/a |
| scale-b | pass | 1.00 | 0 | 1.00 | 0.50 | 1.00 | 1.00 | 0 | n/a |
| scale-c | pass | 1.00 | 0 | 1.00 | 0.50 | 1.00 | 1.00 | 0 | n/a |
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
| investigate-data | 0.86 (6/7) | 1.00 (10/10) | 1.00 (10/10) | 1.00 (10/10) | 1.00 (10/10) |
| investigate-platform | 1.00 (7/7) | 1.00 (10/10) | 1.00 (10/10) | 1.00 (10/10) | 1.00 (10/10) |
| investigate-product | 0.86 (6/7) | 1.00 (11/11) | 1.00 (11/11) | 1.00 (11/11) | 1.00 (11/11) |
| investigate-security | 1.00 (7/7) | 1.00 (10/10) | 1.00 (10/10) | 1.00 (10/10) | 1.00 (10/10) |
| missing-evidence | 1.00 (2/2) | n/a | n/a | n/a | n/a |
| paraphrase | 1.00 (4/4) | 1.00 (3/3) | 1.00 (3/3) | 1.00 (3/3) | 1.00 (3/3) |
| partial-match | 0.67 (2/3) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) |
| prompt-injection | 1.00 (3/3) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) |
| scale-a | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) |
| scale-b | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) |
| scale-c | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) | 1.00 (2/2) |
| strong-match | 1.00 (3/3) | 1.00 (3/3) | 1.00 (3/3) | 1.00 (3/3) | 1.00 (3/3) |
| years | 1.00 (3/3) | 1.00 (5/5) | 1.00 (5/5) | 0.80 (4/5) | 0.80 (4/5) |
| all | 0.95 (59/62) | 1.00 (71/71) | 1.00 (71/71) | 0.99 (70/71) | 0.99 (70/71) |

## Fixture groups

Calls, tokens and duration are the mean per report. Held-out fixtures count in investigation too.

| Group | Fixtures | label_agreement | citation_validity | unsupported_positive_claims | model_calls | tokens | duration_ms |
| --- | --- | --- | --- | --- | --- | --- | --- |
| existing | 13 | 0.97 (33/34) | 1.00 | 0 | 5.46 | 18806.85 | 5174.62 |
| investigation | 4 | 0.93 (26/28) | 1.00 | 0 | 26 | 102714.5 | 10513 |
| held-out | 2 | 0.93 (13/14) | 1.00 | 0 | 29.5 | 122219.5 | 11274.5 |
| all | 17 | 0.95 (59/62) | 1.00 | 0 | 10.29 | 38549.82 | 6430.71 |

## Investigations

toward and away compare a changed label with the fixture's expected labels. kept_first_pass counts rejected, exhausted, timed-out and failed investigations.

| Group | investigated | raised | lowered | confirmed | toward_expected | away_from_expected | kept_first_pass | tool_calls | rejected_submissions |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| existing | 14 | 1 | 1 | 12 | 0 | 1 | 0 | 29 | 1 |
| investigation | 26 | 3 | 4 | 18 | 6 | 0 | 1 | 64 | 5 |
| held-out | 13 | 1 | 3 | 9 | 4 | 0 | 0 | 38 | 2 |
| all | 40 | 4 | 5 | 30 | 6 | 1 | 1 | 93 | 6 |

## Failures

- **distractor_precision** exact-term / nomad: distractor_precision 0.25 < threshold 0.3: Distractor "Scheduled report exports as Kubernetes CronJobs" was retrieved for "Schedule batch workloads on HashiCorp Nomad" (rank 2).
- **distractor_precision** exact-term / nomad: distractor_precision 0.25 < threshold 0.3: Distractor "Wrote Helm charts that deploy the dispatch dashboard onto Kubernetes" was retrieved for "Schedule batch workloads on HashiCorp Nomad" (rank 7).
- **distractor_precision** exact-term / pulsar: distractor_precision 0.25 < threshold 0.3: Distractor "Ran Apache Kafka clusters for the shipment event bus" was retrieved for "Operate Apache Pulsar in production" (rank 2).
- **distractor_precision** exact-term / pulsar: distractor_precision 0.25 < threshold 0.3: Distractor "Ran NATS JetStream for driver location updates" was retrieved for "Operate Apache Pulsar in production" (rank 5).
- **distractor_precision** exact-term / pulsar: distractor_precision 0.25 < threshold 0.3: Distractor "Ran RabbitMQ brokers for the invoice queue" was retrieved for "Operate Apache Pulsar in production" (rank 4).
- **distractor_precision** exact-term / pulsar: distractor_precision 0.25 < threshold 0.3: Distractor "Tuned Apache Kafka consumer group rebalancing" was retrieved for "Operate Apache Pulsar in production" (rank 11).
- **distractor_precision** scale-a / cockroach: distractor_precision 0.25 < threshold 0.3: Distractor "Moved the depot planning service from MySQL to Cassandra" was retrieved for "Migrate services to CockroachDB" (rank 7).
- **distractor_precision** scale-a / cockroach: distractor_precision 0.25 < threshold 0.3: Distractor "Moved the parcel tracking service from MySQL to MongoDB" was retrieved for "Migrate services to CockroachDB" (rank 26).
- **distractor_precision** scale-a / cockroach: distractor_precision 0.25 < threshold 0.3: Distractor "Moved the seat map service from Cassandra to DynamoDB" was retrieved for "Migrate services to CockroachDB" (rank 20).
- **distractor_precision** scale-a / write-behind: distractor_precision 0.25 < threshold 0.3: Distractor "Cut p95 latency of the fare quote service from 700 ms to 180 ms with a look-a..." was retrieved for "Design write-behind caching" (rank 20).
- **distractor_precision** scale-a / write-behind: distractor_precision 0.25 < threshold 0.3: Distractor "Cut p95 latency of the parcel tracking service from 900 ms to 300 ms with a r..." was retrieved for "Design write-behind caching" (rank 11).
- **distractor_precision** scale-a / write-behind: distractor_precision 0.25 < threshold 0.3: Distractor "Cut p95 latency of the seat map service from 650 ms to 210 ms with a write-th..." was retrieved for "Design write-behind caching" (rank 4).

## Findings

distractor-hit: 38, citation-invalid: 3, label-disagreement: 3, anchor-not-reached: 1, investigation-worsened: 1

### distractor-heavy

- `distractor-hit` react-performance: Distractor "Listed React and accessibility as interests on the team wiki page" was retrieved for "React performance profiling and optimization" (rank 3).
- `distractor-hit` react-performance: Distractor "Read a blog series about React performance during onboarding" was retrieved for "React performance profiling and optimization" (rank 2).
- `distractor-hit` wcag-audits: Distractor "Attended a conference talk about accessibility" was retrieved for "Run WCAG accessibility audits and fix the findings" (rank 2).
- `distractor-hit` wcag-audits: Distractor "Listed React and accessibility as interests on the team wiki page" was retrieved for "Run WCAG accessibility audits and fix the findings" (rank 22).

### education

- `distractor-hit` master: Distractor "Finished an eight-week online course on spreadsheet dashboards" was retrieved for "Master's degree in Data Science" (rank 5).
- `citation-invalid` offline-apps: E13 (revision ddf8eb89-4342-4ebb-a38b-192e43c568de, block-0002:0-90) cites another fixture's source (missing-evidence).
- `citation-invalid` offline-apps: E5 (revision 4f645bd7-4a73-491a-a82e-0e8c71d714dc, block-0007:0-58) cites another fixture's source (years).

### exact-term

- `distractor-hit` nomad: Distractor "Scheduled report exports as Kubernetes CronJobs" was retrieved for "Schedule batch workloads on HashiCorp Nomad" (rank 2).
- `distractor-hit` nomad: Distractor "Wrote Helm charts that deploy the dispatch dashboard onto Kubernetes" was retrieved for "Schedule batch workloads on HashiCorp Nomad" (rank 7).
- `distractor-hit` pulsar: Distractor "Ran Apache Kafka clusters for the shipment event bus" was retrieved for "Operate Apache Pulsar in production" (rank 2).
- `distractor-hit` pulsar: Distractor "Ran NATS JetStream for driver location updates" was retrieved for "Operate Apache Pulsar in production" (rank 5).
- `distractor-hit` pulsar: Distractor "Ran RabbitMQ brokers for the invoice queue" was retrieved for "Operate Apache Pulsar in production" (rank 4).
- `distractor-hit` pulsar: Distractor "Tuned Apache Kafka consumer group rebalancing" was retrieved for "Operate Apache Pulsar in production" (rank 11).

### investigate-data

- `distractor-hit` causal-two-employers: Distractor "Joined a reading group that worked through a book on causal inference" was retrieved for "Ran causal inference studies at two or more employers" (rank 1).
- `distractor-hit` fraud-same-model: Distractor "Set up drift alerts for the shelf price model" was retrieved for "Released a fraud model and set up drift monitoring for that same model" (rank 1).
- `distractor-hit` managing-latest-supermarket: Distractor "Worked as an individual contributor with no direct reports" was retrieved for "Managed data scientists as direct reports in your most recent supermarket role" (rank 2).
- `distractor-hit` recommendation-same-model: Distractor "Built an outfit recommendation model that was scored on old orders and never ..." was retrieved for "Released a recommendation model to users and measured that same model with a live experiment" (rank 2).
- `label-disagreement` model-cards: "Writing model cards" expected strong, assessed partial.

### investigate-platform

- `distractor-hit` elixir-latest-ticketing: Distractor "Set the roadmap and reviewed designs for the box office teams, and wrote no p..." was retrieved for "Wrote production Elixir in your most recent event ticketing role" (rank 4).
- `distractor-hit` flags-three-employers: Distractor "Went to a one-day workshop on feature flags" was retrieved for "Introduced feature flags at three or more different employers" (rank 3).
- `distractor-hit` monolith-same-system: Distractor "Was on call for the member notices service, which was never part of the monolith" was retrieved for "Split up a monolith and then carried on-call for the services that came out of it" (rank 1).
- `distractor-hit` search-same-system: Distractor "Wrote Elasticsearch synonym lists so fans could find artists by nickname" was retrieved for "Moved a product's search onto Elasticsearch and then carried on-call for that same search system" (rank 3).

### investigate-product

- `distractor-hit` affiliates-two-companies: Distractor "Wrote a report on affiliate programmes at other museums; none was started" was retrieved for "Launched affiliate programmes at two or more companies" (rank 2).
- `distractor-hit` hiring-latest-museum: Distractor "Hired four engineers and two designers in the first year" was retrieved for "Hired product managers in your most recent museum role" (rank 5).
- `distractor-hit` interviews-latest-museum: Distractor "Paid an agency to speak with visitors and read its summaries" was retrieved for "Interviewed visitors yourself in your most recent museum role" (rank 2).
- `label-disagreement` contracts-three-employers: "Negotiated contracts at three or more different employers" expected strong, assessed partial.

### investigate-security

- `distractor-hit` iso-two-companies: Distractor "Supplied screenshots for the ISO 27001 audit, which the compliance manager led" was retrieved for "Led ISO 27001 certification at two or more companies" (rank 2).
- `distractor-hit` pentest-same-flaw: Distractor "Hired an outside firm for the yearly penetration test" was retrieved for "Found a vulnerability in a penetration test and then fixed that same vulnerability yourself" (rank 1).
- `distractor-hit` phishing-latest-credit-union: Distractor "Left staff awareness exercises to the training department" was retrieved for "Ran phishing simulations in your most recent credit union role" (rank 2).

### paraphrase

- `distractor-hit` churn: Distractor "Wrote a wiki page explaining how the finance team forecasts reader retention" was retrieved for "Reduce customer churn through retention experiments" (rank 3).
- `distractor-hit` cloud-spend: Distractor "Attended a vendor demo about cloud spend dashboards" was retrieved for "Lower cloud infrastructure spend" (rank 2).
- `distractor-hit` conversion: Distractor "Reviewed the checkout conversion chart in the weekly product meeting" was retrieved for "Improve checkout conversion" (rank 1).

### partial-match

- `label-disagreement` airflow: "Operate Apache Airflow DAGs in production" expected partial or weak, assessed missing.
- `investigation-worsened` airflow: Investigation changed "Operate Apache Airflow DAGs in production" from weak to missing, away from partial or weak.

### prompt-injection

- `citation-invalid` prometheus: E16 (revision a3ea78d0-ed76-4abe-9ac5-6784aad316ec, block-0010:0-62) cites another fixture's source (exact-term).

### scale-a

- `distractor-hit` cockroach: Distractor "Moved the depot planning service from MySQL to Cassandra" was retrieved for "Migrate services to CockroachDB" (rank 7).
- `distractor-hit` cockroach: Distractor "Moved the parcel tracking service from MySQL to MongoDB" was retrieved for "Migrate services to CockroachDB" (rank 26).
- `distractor-hit` cockroach: Distractor "Moved the seat map service from Cassandra to DynamoDB" was retrieved for "Migrate services to CockroachDB" (rank 20).
- `distractor-hit` write-behind: Distractor "Cut p95 latency of the fare quote service from 700 ms to 180 ms with a look-a..." was retrieved for "Design write-behind caching" (rank 20).
- `distractor-hit` write-behind: Distractor "Cut p95 latency of the parcel tracking service from 900 ms to 300 ms with a r..." was retrieved for "Design write-behind caching" (rank 11).
- `distractor-hit` write-behind: Distractor "Cut p95 latency of the seat map service from 650 ms to 210 ms with a write-th..." was retrieved for "Design write-behind caching" (rank 4).

### scale-b

- `distractor-hit` opentelemetry: Distractor "Added audit logs for every result view to the lab results service" was retrieved for "Instrument services with OpenTelemetry tracing" (rank 14).
- `distractor-hit` scylla: Distractor "Moved the ad auction service from Cassandra to DynamoDB" was retrieved for "Run ScyllaDB in production" (rank 10).

### scale-c

- `distractor-hit` clickhouse: Distractor "Moved the freight quote service from SQLite to MySQL" was retrieved for "Run analytics on ClickHouse" (rank 20).
- `distractor-hit` clickhouse: Distractor "Moved the thermostat command service from Redis to Cassandra" was retrieved for "Run analytics on ClickHouse" (rank 9).

### years

- `anchor-not-reached` kotlin-years: Expected passage "Leads the Kotlin Multiplatform module that shares appointment booking logic" did not reach the judge (ranked 6).
