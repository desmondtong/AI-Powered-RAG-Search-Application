import type { RagEvalFixtureInput } from "../fixtureSchema";
import { RAG_EVAL_FIXTURE_SCHEMA_VERSION } from "../versions";
import { LIVE_INITIAL, OFFLINE_EXACT } from "./thresholds";

/**
 * Synthetic scale library (design D7): three long documents of eight experiences each, built from the same four
 * achievement shapes so every passage has near-duplicates that differ only in the system, tool or numbers. Together
 * with the other fixtures, the seeded corpus holds about two hundred evidence items. Each document owns two exact
 * terms that appear nowhere else in the corpus; its requirements ask for those terms among their near-duplicates.
 */
interface ScaleExperience {
  project: string;
  role: string;
  org: string;
  orgKind: string;
  period: string;
  system: string;
  cache: string;
  latency: [number, number];
  oldStore: string;
  newStore: string;
  feature: string;
  outcome: string;
  incident: string;
  fix: string;
}

export function latencyPassage(experience: ScaleExperience) {
  return `Cut p95 latency of the ${experience.system} from ${experience.latency[0]} ms to ${experience.latency[1]} ms with a ${experience.cache} cache`;
}

export function migrationPassage(experience: ScaleExperience) {
  return `Moved the ${experience.system} from ${experience.oldStore} to ${experience.newStore}`;
}

export function featurePassage(experience: ScaleExperience) {
  return `Added ${experience.feature} to the ${experience.system}`;
}

function paragraphs(experiences: ScaleExperience[]) {
  return experiences.flatMap((experience) => [
    `${experience.project} (synthetic project). Role: ${experience.role} at ${experience.org}, a fictional ${experience.orgKind}, ${experience.period}.`,
    `${latencyPassage(experience)} in front of the main database.`,
    `${migrationPassage(experience)} with a dual-write cutover and no downtime.`,
    `${featurePassage(experience)}, which ${experience.outcome}.`,
    `Ran the incident review after the ${experience.system} ${experience.incident}, and shipped ${experience.fix}.`,
  ]);
}

function experience(
  project: string,
  role: string,
  org: string,
  orgKind: string,
  period: string,
  system: string,
  cache: string,
  latency: [number, number],
  stores: [string, string],
  feature: string,
  outcome: string,
  incident: string,
  fix: string,
): ScaleExperience {
  return { project, role, org, orgKind, period, system, cache, latency, oldStore: stores[0], newStore: stores[1], feature, outcome, incident, fix };
}

const A = [
  experience("Gannet Parcel Tracking", "Backend Engineer", "Gannet Couriers", "courier company", "from May 2012 to April 2014", "parcel tracking service", "read-through", [900, 300], ["MySQL", "MongoDB"], "idempotency keys", "stopped duplicate scans from creating ghost parcels", "ran out of disk", "disk usage alerts at seventy percent"),
  experience("Gannet Depot Planner", "Backend Engineer", "Gannet Couriers", "courier company", "from May 2014 to January 2016", "depot planning service", "write-behind", [1200, 250], ["MySQL", "Cassandra"], "per-depot rate limits", "kept one busy depot from starving the others", "stalled on a table lock during a schema change", "expand-and-contract schema changes"),
  experience("Osprey Fare Engine", "Software Engineer", "Osprey Rail", "rail operator", "from February 2016 to March 2017", "fare quote service", "look-aside", [700, 180], ["MongoDB", "CockroachDB"], "signed webhooks", "let ticket resellers verify every fare update", "served stale fares for an hour", "cache keys that include the timetable version"),
  experience("Osprey Seat Map", "Software Engineer", "Osprey Rail", "rail operator", "from April 2017 to October 2018", "seat map service", "write-through", [650, 210], ["Cassandra", "DynamoDB"], "soft deletes with a restore window", "let station staff undo seat block mistakes", "double-booked seats during a deploy", "a reservation lock check in the deploy pipeline"),
  experience("Puffin Warehouse Picker", "Senior Engineer", "Puffin Goods", "wholesale company", "from November 2018 to August 2020", "pick list service", "in-process", [500, 120], ["SQLite", "MySQL"], "bulk import endpoints", "loaded a whole supplier catalogue in one request", "hit its connection pool limit", "a pool size check at startup"),
  experience("Puffin Returns Desk", "Senior Engineer", "Puffin Goods", "wholesale company", "from September 2020 to May 2021", "returns desk service", "read-through", [820, 260], ["MongoDB", "MariaDB"], "circuit breakers around the label printer", "kept returns flowing when printers jammed", "dropped refund events during a failover", "an outbox table for refund events"),
  experience("Kittiwake Billing Hub", "Staff Engineer", "Kittiwake Energy", "energy retailer", "from June 2021 to December 2023", "billing hub service", "near", [1100, 400], ["Couchbase", "MySQL"], "canary releases", "caught a rounding bug before it reached every customer", "leaked memory under month-end load", "heap alerts tied to the month-end batch"),
  experience("Kittiwake Meter Reads", "Staff Engineer", "Kittiwake Energy", "energy retailer", "from January 2024 to the present", "meter read service", "look-aside", [950, 330], ["DynamoDB", "Cassandra"], "message deduplication", "removed double meter reads from invoices", "lost a day of readings after a queue purge", "a purge guard that needs two approvals"),
];

const B = [
  experience("Heron Clinic Booking", "Software Engineer", "Heron Care", "clinic group", "from March 2011 to July 2013", "appointment booking service", "read-through", [880, 290], ["MySQL", "MariaDB"], "per-clinic quotas", "kept one large clinic from filling every slot", "sent reminders twice after a retry storm", "jittered retries with a per-message budget"),
  experience("Heron Lab Results", "Software Engineer", "Heron Care", "clinic group", "from August 2013 to June 2015", "lab results service", "write-through", [760, 240], ["MongoDB", "ScyllaDB"], "audit logs for every result view", "showed which clinician opened each result", "exposed results to the wrong clinic for ten minutes", "clinic checks inside every query"),
  experience("Cormorant Ad Auction", "Backend Engineer", "Cormorant Media", "advertising company", "from July 2015 to May 2017", "ad auction service", "in-process", [400, 90], ["Cassandra", "DynamoDB"], "request hedging", "trimmed the slowest bids without extra servers", "overspent a campaign budget by a fifth", "a budget check before every bid"),
  experience("Cormorant Creative Store", "Backend Engineer", "Cormorant Media", "advertising company", "from June 2017 to February 2019", "creative asset service", "look-aside", [1300, 450], ["MySQL", "Couchbase"], "OpenTelemetry tracing", "showed which downstream call slowed each upload", "timed out on large video uploads", "resumable uploads in eight megabyte parts"),
  experience("Shearwater Loyalty", "Senior Engineer", "Shearwater Hotels", "hotel chain", "from March 2019 to January 2021", "loyalty points service", "near", [990, 310], ["Couchbase", "MongoDB"], "blue-green deploys", "let the team ship points rules during the day", "awarded points twice after a replay", "a replay guard keyed by stay number"),
  experience("Shearwater Room Pricing", "Senior Engineer", "Shearwater Hotels", "hotel chain", "from February 2021 to April 2022", "room pricing service", "two-tier", [720, 200], ["DynamoDB", "MySQL"], "structured audit logs", "explained every price change to the revenue team", "published negative prices for a night", "a floor price check before publishing"),
  experience("Skua Grant Portal", "Lead Engineer", "Skua Foundation", "charity", "from May 2022 to September 2024", "grant application service", "edge", [1500, 380], ["SQLite", "MariaDB"], "server-sent events", "showed applicants their review status as it changed", "lost draft applications after a session timeout", "autosave every thirty seconds"),
  experience("Skua Donor Ledger", "Lead Engineer", "Skua Foundation", "charity", "from October 2024 to the present", "donor ledger service", "write-through", [610, 170], ["MariaDB", "Cassandra"], "batch export jobs", "gave the finance team a nightly donor file", "rounded gift aid totals the wrong way", "decimal money types throughout the ledger"),
];

const C = [
  experience("Tern Freight Quotes", "Developer", "Tern Shipping", "shipping line", "from January 2010 to November 2011", "freight quote service", "look-aside", [1050, 350], ["SQLite", "MySQL"], "quote versioning", "let brokers compare a quote with its earlier versions", "quoted the wrong currency for a day", "currency codes on every stored amount"),
  experience("Tern Port Calls", "Developer", "Tern Shipping", "shipping line", "from December 2011 to October 2013", "port call service", "read-through", [870, 280], ["MySQL", "ClickHouse"], "search-as-you-type", "found a vessel after three letters", "showed yesterday's berths after a cache flush failed", "a berth cache that expires on every schedule change"),
  experience("Plover Smart Thermostat", "Software Engineer", "Plover Home", "home devices company", "from November 2013 to August 2015", "thermostat command service", "in-process", [300, 60], ["Redis", "Cassandra"], "Apache Arrow Flight endpoints", "let analysts pull a month of thermostat readings in seconds", "turned off heating in a cold snap", "a minimum temperature guard on every command"),
  experience("Plover Energy Reports", "Software Engineer", "Plover Home", "home devices company", "from September 2015 to March 2017", "energy report service", "write-through", [1400, 520], ["MongoDB", "DynamoDB"], "webhooks with signed payloads", "let utility partners receive monthly reports", "mailed reports to the wrong households", "an address check against the device owner"),
  experience("Avocet Course Catalogue", "Senior Developer", "Avocet Learning", "online learning company", "from April 2017 to June 2019", "course catalogue service", "near", [760, 230], ["MariaDB", "MongoDB"], "soft deletes with an undo button", "let authors restore a removed lesson", "hid every course for twenty minutes", "a publish flag that defaults to visible"),
  experience("Avocet Quiz Engine", "Senior Developer", "Avocet Learning", "online learning company", "from July 2019 to February 2021", "quiz grading service", "two-tier", [680, 150], ["Couchbase", "DynamoDB"], "circuit breakers around the plagiarism checker", "kept grading running when the checker slowed", "graded a whole class as zero", "a grade sanity check before release"),
  experience("Dunlin Fleet Telemetry", "Principal Engineer", "Dunlin Logistics", "trucking company", "from March 2021 to July 2023", "fleet telemetry service", "edge", [1250, 410], ["Cassandra", "MariaDB"], "message deduplication", "removed repeated GPS points from trip histories", "dropped a night of engine readings", "a backlog alarm on the ingest queue"),
  experience("Dunlin Driver Hours", "Principal Engineer", "Dunlin Logistics", "trucking company", "from August 2023 to the present", "driver hours service", "read-through", [940, 270], ["DynamoDB", "Couchbase"], "per-fleet rate limits", "kept one large fleet from slowing the others", "let a driver exceed legal hours", "a hard stop when a shift reaches its limit"),
];

function find(experiences: ScaleExperience[], predicate: (experience: ScaleExperience) => boolean) {
  const found = experiences.filter(predicate);
  if (found.length !== 1) throw new Error(`Scale library expected one matching experience, found ${found.length}.`);
  return found[0];
}

function scaleFixture(input: {
  id: string;
  title: string;
  fileStem: string;
  experiences: ScaleExperience[];
  jdTitle: string;
  first: { id: string; text: string; jd: string; match: string[]; query: string; anchor: string; distractors: string[]; rationale: string };
  second: { id: string; text: string; jd: string; match: string[]; query: string; anchor: string; distractors: string[]; rationale: string };
}): RagEvalFixtureInput {
  const { first, second } = input;
  return {
    schema_version: RAG_EVAL_FIXTURE_SCHEMA_VERSION,
    fixture_id: input.id,
    title: input.title,
    experience: { file_stem: input.fileStem, paragraphs: paragraphs(input.experiences) },
    jd_text: [input.jdTitle, `Required: ${first.jd}.`, `Required: ${second.jd}.`].join("\n"),
    expected_requirements: [
      { id: first.id, text: first.text, importance: "required", match_any: first.match, expected_fit: ["strong", "partial"], stress: "exact-term" },
      { id: second.id, text: second.text, importance: "required", match_any: second.match, expected_fit: ["strong", "partial"], stress: "exact-term" },
    ],
    expected_evidence: { [first.id]: [first.anchor], [second.id]: [second.anchor] },
    expected_gaps: [],
    distractors: { [first.id]: first.distractors, [second.id]: second.distractors },
    tolerated_requirements: [input.jdTitle.toLowerCase()],
    revision_plan: { kind: "single" },
    thresholds: { offline: OFFLINE_EXACT, live: LIVE_INITIAL },
    offline: {
      requirements: [
        { text: first.text, importance: "required", retrieval_query: first.query },
        { text: second.text, importance: "required", retrieval_query: second.query },
      ],
      search: { [first.query]: [first.anchor], [second.query]: [second.anchor] },
      report: [
        { requirement: 1, fit: "strong", rationale: first.rationale, cite: [first.anchor] },
        { requirement: 2, fit: "strong", rationale: second.rationale, cite: [second.anchor] },
      ],
    },
  };
}

const writeBehind = find(A, (entry) => entry.cache === "write-behind");
const cockroach = find(A, (entry) => entry.newStore === "CockroachDB");
const tracing = find(B, (entry) => entry.feature === "OpenTelemetry tracing");
const scylla = find(B, (entry) => entry.newStore === "ScyllaDB");
const arrowFlight = find(C, (entry) => entry.feature === "Apache Arrow Flight endpoints");
const clickhouse = find(C, (entry) => entry.newStore === "ClickHouse");

export const scaleLibraryFixtures: RagEvalFixtureInput[] = [
  scaleFixture({
    id: "scale-a",
    title: "Scale library A: courier, rail, wholesale and energy services (synthetic)",
    fileStem: "gannet-osprey-puffin-kittiwake",
    experiences: A,
    jdTitle: "Backend Engineer",
    first: {
      id: "write-behind",
      text: "Design write-behind caching",
      jd: "design write-behind caching for slow databases",
      match: ["write-behind"],
      query: "write-behind cache in front of a database",
      anchor: latencyPassage(writeBehind),
      distractors: A.filter((entry) => entry !== writeBehind).slice(0, 3).map(latencyPassage),
      rationale: "The cited passage shows a write-behind cache that cut latency.",
    },
    second: {
      id: "cockroach",
      text: "Migrate services to CockroachDB",
      jd: "migrate services to CockroachDB",
      match: ["cockroach"],
      query: "migrated a service to CockroachDB",
      anchor: migrationPassage(cockroach),
      distractors: A.filter((entry) => entry !== cockroach).slice(0, 3).map(migrationPassage),
      rationale: "The cited passage shows a move to CockroachDB.",
    },
  }),
  scaleFixture({
    id: "scale-b",
    title: "Scale library B: clinic, advertising, hotel and charity services (synthetic)",
    fileStem: "heron-cormorant-shearwater-skua",
    experiences: B,
    jdTitle: "Senior Engineer",
    first: {
      id: "opentelemetry",
      text: "Instrument services with OpenTelemetry tracing",
      jd: "instrument services with OpenTelemetry tracing",
      match: ["opentelemetry"],
      query: "added OpenTelemetry tracing to a service",
      anchor: featurePassage(tracing),
      distractors: B.filter((entry) => entry !== tracing).slice(0, 3).map(featurePassage),
      rationale: "The cited passage shows OpenTelemetry tracing added to a service.",
    },
    second: {
      id: "scylla",
      text: "Run ScyllaDB in production",
      jd: "run ScyllaDB in production",
      match: ["scylla"],
      query: "moved a service to ScyllaDB",
      anchor: migrationPassage(scylla),
      distractors: B.filter((entry) => entry !== scylla).slice(0, 3).map(migrationPassage),
      rationale: "The cited passage shows a move to ScyllaDB.",
    },
  }),
  scaleFixture({
    id: "scale-c",
    title: "Scale library C: shipping, home device, learning and trucking services (synthetic)",
    fileStem: "tern-plover-avocet-dunlin",
    experiences: C,
    jdTitle: "Principal Engineer",
    first: {
      id: "arrow-flight",
      text: "Serve data over Apache Arrow Flight",
      jd: "serve analytical data over Apache Arrow Flight",
      match: ["arrow flight"],
      query: "added Apache Arrow Flight endpoints",
      anchor: featurePassage(arrowFlight),
      distractors: C.filter((entry) => entry !== arrowFlight).slice(0, 3).map(featurePassage),
      rationale: "The cited passage shows Apache Arrow Flight endpoints added to a service.",
    },
    second: {
      id: "clickhouse",
      text: "Run analytics on ClickHouse",
      jd: "run analytics on ClickHouse",
      match: ["clickhouse"],
      query: "moved a service to ClickHouse",
      anchor: migrationPassage(clickhouse),
      distractors: C.filter((entry) => entry !== clickhouse).slice(0, 3).map(migrationPassage),
      rationale: "The cited passage shows a move to ClickHouse.",
    },
  }),
];
