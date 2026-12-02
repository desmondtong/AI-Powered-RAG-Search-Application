import type { RagEvalFixtureInput } from "../fixtureSchema";
import { RAG_EVAL_FIXTURE_SCHEMA_VERSION } from "../versions";
import { LIVE_INITIAL, OFFLINE_EXACT } from "./thresholds";

const PULSAR = "Ran Apache Pulsar clusters for the billing event bus";
const KAFKA = "Ran Apache Kafka clusters for the shipment event bus";
const RABBIT = "Ran RabbitMQ brokers for the invoice queue";
const NATS = "Ran NATS JetStream for driver location updates";
const KAFKA_TUNING = "Tuned Apache Kafka consumer group rebalancing";
const NOMAD = "Moved nightly batch jobs from cron hosts onto HashiCorp Nomad";
const HELM = "Wrote Helm charts that deploy the dispatch dashboard onto Kubernetes";
const CRONJOB = "Scheduled report exports as Kubernetes CronJobs";

/** Exact tool names among near-identical passages that name a different tool (design D7, exact-term stress). */
export const exactTermFixture: RagEvalFixtureInput = {
  schema_version: RAG_EVAL_FIXTURE_SCHEMA_VERSION,
  fixture_id: "exact-term",
  title: "Exact term: the named platform among look-alike platforms (synthetic)",
  experience: {
    file_stem: "lanternfish-event-platform",
    paragraphs: [
      "Lanternfish Event Platform (synthetic project). Role: Platform Engineer at Lanternfish Freight, a fictional logistics company, from March 2020 to May 2023.",
      "Ran Apache Pulsar clusters for the billing event bus, including tiered storage and geo-replication between two regions.",
      "Ran Apache Kafka clusters for the shipment event bus, including MirrorMaker replication between two regions.",
      "Ran RabbitMQ brokers for the invoice queue, including quorum queues and federation between two regions.",
      "Ran NATS JetStream for driver location updates, including stream mirroring between two regions.",
      "Moved nightly batch jobs from cron hosts onto HashiCorp Nomad, packing forty jobs onto six client nodes.",
      "Wrote Helm charts that deploy the dispatch dashboard onto Kubernetes.",
      "Scheduled report exports as Kubernetes CronJobs that run every hour.",
      "Built a schema registry check that rejects event payloads missing a version field.",
      "Kept consumer lag dashboards in Grafana for every event topic.",
      "Wrote runbooks for broker failover drills held each quarter.",
      "Harbor Ledger Sync (synthetic project). Role: Site Reliability Engineer at Harbor Ledger, a fictional payments company, from June 2023 to the present.",
      "Tuned Apache Kafka consumer group rebalancing to cut duplicate payment events by half.",
      "Replaced a hand-written retry loop with a dead letter queue on the RabbitMQ invoice broker.",
      "Configured Ansible playbooks that provision load balancers and DNS records for the ledger service.",
    ],
  },
  jd_text: [
    "Platform Engineer",
    "Required: operate Apache Pulsar in production.",
    "Required: schedule batch workloads on HashiCorp Nomad.",
    "Preferred: define cloud resources with Pulumi.",
  ].join("\n"),
  expected_requirements: [
    { id: "pulsar", text: "Operate Apache Pulsar in production", importance: "required", match_any: ["pulsar"], expected_fit: ["strong", "partial"], stress: "exact-term" },
    { id: "nomad", text: "Schedule batch workloads on HashiCorp Nomad", importance: "required", match_any: ["nomad"], expected_fit: ["strong", "partial"], stress: "exact-term" },
    { id: "pulumi", text: "Define cloud resources with Pulumi", importance: "preferred", match_any: ["pulumi"], expected_fit: ["missing", "weak"], stress: "exact-term" },
  ],
  expected_evidence: {
    pulsar: [PULSAR],
    nomad: [NOMAD],
  },
  expected_gaps: ["pulumi"],
  distractors: {
    pulsar: [KAFKA, RABBIT, NATS, KAFKA_TUNING],
    nomad: [HELM, CRONJOB],
  },
  tolerated_requirements: ["platform engineer"],
  revision_plan: { kind: "single" },
  thresholds: { offline: OFFLINE_EXACT, live: LIVE_INITIAL },
  offline: {
    requirements: [
      { text: "Operate Apache Pulsar in production", importance: "required", retrieval_query: "ran Apache Pulsar clusters in production" },
      { text: "Schedule batch workloads on HashiCorp Nomad", importance: "required", retrieval_query: "scheduled batch jobs on HashiCorp Nomad" },
      { text: "Define cloud resources with Pulumi", importance: "preferred", retrieval_query: "Pulumi cloud resources" },
    ],
    search: {
      "ran Apache Pulsar clusters in production": [PULSAR],
      "scheduled batch jobs on HashiCorp Nomad": [NOMAD],
      "Pulumi cloud resources": [],
    },
    report: [
      { requirement: 1, fit: "strong", rationale: "The cited passage shows running Apache Pulsar clusters.", cite: [PULSAR] },
      { requirement: 2, fit: "strong", rationale: "The cited passage shows batch jobs moved onto HashiCorp Nomad.", cite: [NOMAD] },
      { requirement: 3, fit: "missing", rationale: "No provided evidence mentions Pulumi.", cite: [] },
    ],
  },
};
