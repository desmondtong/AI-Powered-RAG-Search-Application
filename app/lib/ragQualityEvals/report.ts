import { identityKey } from "./anchors";
import { RAG_EVAL_COUNT_METRICS, RAG_EVAL_METRICS, type RagEvalMetric } from "./fixtureSchema";
import { OFFLINE_HARNESS_METRICS, RAG_EVAL_MEASURES, type AnchorStage, type FixtureScore, type RagEvalMeasure } from "./metrics";
import type { RunProvenance } from "./provenance";
import {
  FINDING_CATEGORIES,
  INVESTIGATION_COUNTS,
  type CorpusIndex,
  type Finding,
  type FindingCategory,
  type FixtureCorpus,
  type FixtureMetrics,
  type FixtureObservation,
  type InvestigationCounts,
  type RagEvalMode,
  type ReportUsage,
} from "./types";
import { RAG_EVAL_FIXTURE_SCHEMA_VERSION, RAG_EVAL_REPORT_SCHEMA_VERSION, RAG_EVAL_RUNNER_VERSION } from "./versions";

/** The finding category that explains each metric, used to name the requirements behind a failing metric. */
export const METRIC_FINDING_CATEGORY: Record<RagEvalMetric, FindingCategory> = {
  requirement_recall: "requirement-miss",
  unsupported_requirements: "unsupported-requirement",
  retrieval_recall: "retrieval-miss",
  distractor_precision: "distractor-hit",
  ingestion_coverage: "coverage-miss",
  citation_validity: "citation-invalid",
  unsupported_positive_claims: "unsupported-positive-claim",
  gap_visibility: "gap-hidden",
};

/** Fixture groups scored apart from the aggregate. Held-out fixtures count in `investigation` too. */
export const FIXTURE_GROUPS = ["existing", "investigation", "held-out", "interview"] as const;
export type FixtureGroup = (typeof FIXTURE_GROUPS)[number];

export interface GroupReport {
  fixture_ids: string[];
  metrics: Record<RagEvalMetric, AggregateMetric>;
  measures: Record<RagEvalMeasure, MeasureValue>;
  usage: UsageAggregate;
  investigation: InvestigationCounts;
}

/** Totals over the reports of a run or group, and the mean per report. Null when any report lacks the figure. */
export interface UsageAggregate {
  reports: number;
  total: Record<UsageField, number | null>;
  per_report: Record<UsageField, number | null>;
}

export const USAGE_FIELDS = ["model_calls", "tokens", "duration_ms"] as const;
export type UsageField = (typeof USAGE_FIELDS)[number];

export interface FixtureRunResult {
  corpus: FixtureCorpus;
  observation: FixtureObservation;
  score: FixtureScore;
}

export interface ReportFailure {
  /** A metric name for threshold failures, or a finding category for fatal findings. */
  category: RagEvalMetric | FindingCategory;
  fixture_id: string;
  requirement_id: string | null;
  message: string;
}

export interface CitedRevision {
  source_id: string;
  revision_id: string;
  approved_content_hash: string;
  fixture_id: string | null;
  role: "active" | "latest-unindexed" | "unknown";
  configuration_versions: Record<string, string | null> | null;
}

export interface FixtureReport {
  fixture_id: string;
  title: string;
  fixture_hash: string;
  status: "pass" | "fail";
  source: { source_id: string; file_name: string; active_revision_id: string; latest_unindexed_revision_id: string | null };
  jd_fit: {
    status: "evaluated" | "no_evidence" | null;
    error: { code: string; message: string } | null;
    diagnostics: unknown;
    requirements: Array<{ requirement_id: string; text: string; importance: string; fit: string | null; citations: number; downgraded: boolean }>;
    gaps: string[];
    search_calls: number;
  };
  cited_revisions: CitedRevision[];
  metrics: FixtureMetrics;
  /** Unthresholded measures (design D7): label agreement and where expected evidence was lost. */
  measures: Record<RagEvalMeasure, MeasureValue>;
  anchors: AnchorStage[];
  /** Null for runs recorded before usage was measured. */
  usage: ReportUsage | null;
  /** All zero when the investigator was off. Offline values are harness checks over scripted turns. */
  investigation: InvestigationCounts;
  findings: Finding[];
}

export interface MeasureValue {
  value: number | null;
  numerator: number;
  denominator: number;
}

export interface AggregateMetric {
  value: number | null;
  numerator: number;
  denominator: number | null;
  harness_check: boolean;
}

export interface RagEvalReport {
  report_schema_version: string;
  run_id: string;
  mode: RagEvalMode;
  /** Live reports are non-deterministic evidence; offline reports are reproducible harness runs. */
  live: boolean;
  deterministic: boolean;
  started_at: string;
  finished_at: string;
  versions: {
    fixture_schema: string;
    runner: string;
    report_schema: string;
    /** `investigation` is the prompt version when the investigator ran, null when it was off, absent before it existed. */
    jd_fit: { model: string; requirement_prompt: string; report_prompt: string; validation: string; investigation?: string | null } | null;
  };
  /** Exact code and models behind the run, so later runs can be compared and reproduced. */
  provenance: RunProvenance;
  harness_check_note: string | null;
  /** True for a whole-library ceiling run: no search, no context budget. An upper bound, never a production path. */
  ceiling: boolean;
  status: "pass" | "fail";
  fixtures: FixtureReport[];
  aggregates: Record<RagEvalMetric, AggregateMetric>;
  measure_aggregates: Record<RagEvalMeasure, MeasureValue>;
  usage: UsageAggregate;
  investigation: InvestigationCounts;
  /** Only the groups that have fixtures in this run. */
  groups: Partial<Record<FixtureGroup, GroupReport>>;
  finding_counts: Record<FindingCategory, number>;
  failures: ReportFailure[];
}

const CATEGORY_ORDER = new Map(FINDING_CATEGORIES.map((category, index) => [category, index]));

function sortFindings(findings: Finding[]) {
  return [...findings].sort(
    (left, right) =>
      CATEGORY_ORDER.get(left.category)! - CATEGORY_ORDER.get(right.category)! ||
      (left.requirement_id ?? "").localeCompare(right.requirement_id ?? "") ||
      left.message.localeCompare(right.message),
  );
}

function citedRevisions(observation: FixtureObservation, index: CorpusIndex): CitedRevision[] {
  const seen = new Map<string, CitedRevision>();
  for (const assessment of observation.response?.assessments ?? []) {
    for (const citation of assessment.citations) {
      const key = identityKey(citation);
      if (seen.has(key)) continue;
      const known = index.revisions.get(key);
      seen.set(key, {
        source_id: citation.source_id,
        revision_id: citation.revision_id,
        approved_content_hash: citation.approved_content_hash,
        fixture_id: known?.fixture_id ?? null,
        role: known?.role ?? "unknown",
        configuration_versions: known ? { ...known.export.configuration_versions } : null,
      });
    }
  }
  return [...seen.values()].sort((left, right) => identityKey(left).localeCompare(identityKey(right)));
}

function fixtureReport(result: FixtureRunResult, index: CorpusIndex): FixtureReport {
  const { corpus, observation, score } = result;
  const response = observation.response;
  const findings = sortFindings(score.findings);
  const failed = findings.some((finding) => finding.fatal) || RAG_EVAL_METRICS.some((name) => !score.metrics[name].pass);
  return {
    fixture_id: corpus.fixture.fixture_id,
    title: corpus.fixture.title,
    fixture_hash: corpus.fixture_hash,
    status: failed ? "fail" : "pass",
    source: {
      source_id: corpus.source_id,
      file_name: corpus.file_name,
      active_revision_id: corpus.active.revision_id,
      latest_unindexed_revision_id: corpus.latest_unindexed?.revision_id ?? null,
    },
    jd_fit: {
      status: response?.status ?? null,
      error: observation.error,
      diagnostics: response?.diagnostics ?? null,
      requirements: (response?.requirements ?? []).map((requirement) => {
        const assessment = response!.assessments.find((item) => item.requirement_id === requirement.requirement_id);
        return {
          requirement_id: requirement.requirement_id,
          text: requirement.text,
          importance: requirement.importance,
          fit: assessment?.fit ?? null,
          citations: assessment?.citations.length ?? 0,
          downgraded: assessment?.downgraded ?? false,
        };
      }),
      gaps: (response?.gaps ?? []).map((gap) => gap.requirement_id),
      search_calls: observation.search_calls.length,
    },
    cited_revisions: citedRevisions(observation, index),
    metrics: score.metrics,
    measures: measureValues(score.measures),
    anchors: score.anchors,
    usage: observation.usage ?? null,
    investigation: score.investigation,
    findings,
  };
}

function ratio(numerator: number, denominator: number): MeasureValue {
  return { value: denominator > 0 ? Math.round((numerator / denominator) * 10_000) / 10_000 : null, numerator, denominator };
}

function measureValues(tallies: FixtureScore["measures"]) {
  return Object.fromEntries(RAG_EVAL_MEASURES.map((name) => [name, ratio(tallies[name].numerator, tallies[name].denominator)])) as Record<RagEvalMeasure, MeasureValue>;
}

function failuresFor(report: FixtureReport): ReportFailure[] {
  const failures: ReportFailure[] = [];
  for (const finding of report.findings.filter((item) => item.fatal)) {
    failures.push({ category: finding.category, fixture_id: report.fixture_id, requirement_id: finding.requirement_id, message: finding.message });
  }
  for (const name of RAG_EVAL_METRICS) {
    const result = report.metrics[name];
    if (result.pass) continue;
    const describe = result.value === null ? "could not be measured" : `${result.value} ${result.comparator === ">=" ? "<" : ">"} threshold ${result.threshold}`;
    const related = report.findings.filter((finding) => finding.category === METRIC_FINDING_CATEGORY[name]);
    if (related.length === 0) {
      failures.push({ category: name, fixture_id: report.fixture_id, requirement_id: null, message: `${name} ${describe}.` });
    }
    for (const finding of related) {
      failures.push({ category: name, fixture_id: report.fixture_id, requirement_id: finding.requirement_id, message: `${name} ${describe}: ${finding.message}` });
    }
  }
  return failures;
}

export interface BuildReportInput {
  mode: RagEvalMode;
  runId: string;
  startedAt: number;
  finishedAt: number;
  index: CorpusIndex;
  results: FixtureRunResult[];
  provenance: RunProvenance;
  ceiling?: boolean;
}

function aggregateMetrics(results: FixtureRunResult[], mode: RagEvalMode) {
  return Object.fromEntries(
    RAG_EVAL_METRICS.map((name) => {
      const numerator = results.reduce((sum, result) => sum + result.score.tallies[name].numerator, 0);
      const denominator = results.reduce((sum, result) => sum + result.score.tallies[name].denominator, 0);
      const isCount = RAG_EVAL_COUNT_METRICS.has(name);
      const value = isCount ? numerator : ratio(numerator, denominator).value;
      return [name, { value, numerator, denominator: isCount ? null : denominator, harness_check: mode === "offline" && OFFLINE_HARNESS_METRICS.has(name) }];
    }),
  ) as Record<RagEvalMetric, AggregateMetric>;
}

function aggregateMeasures(results: FixtureRunResult[]) {
  return Object.fromEntries(
    RAG_EVAL_MEASURES.map((name) => [
      name,
      ratio(
        results.reduce((sum, result) => sum + result.score.measures[name].numerator, 0),
        results.reduce((sum, result) => sum + result.score.measures[name].denominator, 0),
      ),
    ]),
  ) as Record<RagEvalMeasure, MeasureValue>;
}

function aggregateUsage(results: FixtureRunResult[]): UsageAggregate {
  const totalOf = (field: UsageField) => {
    const values = results.map((result) => result.observation.usage?.[field] ?? null);
    return values.length > 0 && values.every((value) => value !== null) ? values.reduce<number>((sum, value) => sum + value!, 0) : null;
  };
  const total = Object.fromEntries(USAGE_FIELDS.map((field) => [field, totalOf(field)])) as UsageAggregate["total"];
  const perReport = Object.fromEntries(
    USAGE_FIELDS.map((field) => [field, total[field] === null ? null : Math.round((total[field] / results.length) * 100) / 100]),
  ) as UsageAggregate["per_report"];
  return { reports: results.length, total, per_report: perReport };
}

function aggregateInvestigation(results: FixtureRunResult[]) {
  return Object.fromEntries(
    INVESTIGATION_COUNTS.map((name) => [name, results.reduce((sum, result) => sum + result.score.investigation[name], 0)]),
  ) as InvestigationCounts;
}

function groupReports(results: FixtureRunResult[], mode: RagEvalMode) {
  const inGroup: Record<FixtureGroup, (result: FixtureRunResult) => boolean> = {
    existing: ({ corpus }) => !corpus.fixture.investigation && !corpus.fixture.interview,
    investigation: ({ corpus }) => Boolean(corpus.fixture.investigation),
    "held-out": ({ corpus }) => corpus.fixture.investigation?.held_out === true,
    interview: ({ corpus }) => Boolean(corpus.fixture.interview),
  };
  const groups: Partial<Record<FixtureGroup, GroupReport>> = {};
  for (const name of FIXTURE_GROUPS) {
    const members = results.filter(inGroup[name]);
    if (members.length === 0) continue;
    groups[name] = {
      fixture_ids: members.map((result) => result.corpus.fixture.fixture_id),
      metrics: aggregateMetrics(members, mode),
      measures: aggregateMeasures(members),
      usage: aggregateUsage(members),
      investigation: aggregateInvestigation(members),
    };
  }
  return groups;
}

export function buildRagEvalReport(input: BuildReportInput): RagEvalReport {
  const fixtures = input.results.map((result) => fixtureReport(result, input.index));
  const aggregates = aggregateMetrics(input.results, input.mode);
  const findingCounts = Object.fromEntries(FINDING_CATEGORIES.map((category) => [category, 0])) as Record<FindingCategory, number>;
  for (const fixture of fixtures) {
    for (const finding of fixture.findings) findingCounts[finding.category] += 1;
  }
  const diagnostics = input.results.find((result) => result.observation.response)?.observation.response?.diagnostics;
  const failures = fixtures.flatMap(failuresFor);
  return {
    report_schema_version: RAG_EVAL_REPORT_SCHEMA_VERSION,
    run_id: input.runId,
    mode: input.mode,
    live: input.mode === "live",
    deterministic: input.mode === "offline",
    started_at: new Date(input.startedAt).toISOString(),
    finished_at: new Date(input.finishedAt).toISOString(),
    versions: {
      fixture_schema: RAG_EVAL_FIXTURE_SCHEMA_VERSION,
      runner: RAG_EVAL_RUNNER_VERSION,
      report_schema: RAG_EVAL_REPORT_SCHEMA_VERSION,
      jd_fit: diagnostics
        ? {
            model: diagnostics.model,
            requirement_prompt: diagnostics.requirement_prompt_version,
            report_prompt: diagnostics.report_prompt_version,
            validation: diagnostics.validation_version,
            investigation: input.results.some((result) => result.observation.response?.diagnostics.investigation?.enabled)
              ? (input.results.map((result) => result.observation.response?.diagnostics.investigation).find((entry) => entry?.enabled)?.prompt_version ?? null)
              : null,
          }
        : null,
    },
    provenance: input.provenance,
    harness_check_note:
      input.mode === "offline"
        ? "Offline extraction and retrieval metrics are harness checks over scripted inputs. They prove the scorer, not model or ranking quality."
        : null,
    ceiling: input.ceiling ?? false,
    status: fixtures.every((fixture) => fixture.status === "pass") ? "pass" : "fail",
    fixtures,
    aggregates,
    measure_aggregates: aggregateMeasures(input.results),
    usage: aggregateUsage(input.results),
    investigation: aggregateInvestigation(input.results),
    groups: groupReports(input.results, input.mode),
    finding_counts: findingCounts,
    failures,
  };
}

function formatMetric(name: RagEvalMetric, result: { value: number | null; harness_check: boolean }) {
  const value = result.value === null ? "n/a" : RAG_EVAL_COUNT_METRICS.has(name) ? String(result.value) : result.value.toFixed(2);
  return result.harness_check ? `${value}*` : value;
}

/** One Markdown bullet naming the commit, dirty flag, decision flag and every model with its reported versions. */
export function renderProvenanceLine(provenance: RunProvenance) {
  const commit = provenance.git.commit ? provenance.git.commit.slice(0, 12) : "unknown";
  const dirty = provenance.git.dirty === null ? "" : provenance.git.dirty ? " (uncommitted changes)" : " (clean)";
  const models = provenance.models.length > 0
    ? provenance.models.map((entry) => `${entry.configured} -> ${entry.reported.join(", ") || "not reported"} (${entry.calls} calls)`).join("; ")
    : "none called";
  return `- Provenance: commit ${commit}${dirty}${provenance.decision_run ? ", decision run" : ""}; models: ${models}`;
}

/** Compact human-readable rendering of a report. */
export function renderRagEvalMarkdown(report: RagEvalReport) {
  const lines: string[] = [];
  lines.push(`# RAG quality eval: ${report.status.toUpperCase()}`);
  lines.push("");
  lines.push(`- Mode: ${report.mode}${report.live ? " (live, non-deterministic evidence)" : " (deterministic)"}${report.ceiling ? ", **ceiling run** (whole library, no search, no budget)" : ""}`);
  lines.push(`- Run: ${report.run_id}, ${report.started_at} to ${report.finished_at}`);
  lines.push(`- Versions: fixtures ${report.versions.fixture_schema}, runner ${report.versions.runner}, report ${report.versions.report_schema}`);
  if (report.versions.jd_fit) {
    const jd = report.versions.jd_fit;
    lines.push(`- JD-fit: model ${jd.model}, prompts ${jd.requirement_prompt} and ${jd.report_prompt}, validation ${jd.validation}`);
  }
  lines.push(renderProvenanceLine(report.provenance));
  if (report.harness_check_note) {
    lines.push(`- \\* ${report.harness_check_note}`);
  }
  lines.push("");
  const header = ["Fixture", "Status", ...RAG_EVAL_METRICS];
  lines.push(`| ${header.join(" | ")} |`);
  lines.push(`| ${header.map(() => "---").join(" | ")} |`);
  for (const fixture of report.fixtures) {
    lines.push(`| ${fixture.fixture_id} | ${fixture.status} | ${RAG_EVAL_METRICS.map((name) => `${formatMetric(name, fixture.metrics[name])}${fixture.metrics[name].pass ? "" : " ✗"}`).join(" | ")} |`);
  }
  lines.push(`| all | ${report.status} | ${RAG_EVAL_METRICS.map((name) => formatMetric(name, report.aggregates[name])).join(" | ")} |`);
  lines.push("");
  lines.push("## Measures");
  lines.push("");
  lines.push("Not thresholded. recall_at_8 and recall_at_30 rank expected passages in the search repeated at depth 30; reached_judge counts passages in the classification request.");
  lines.push("");
  const measureHeader = ["Fixture", ...RAG_EVAL_MEASURES];
  lines.push(`| ${measureHeader.join(" | ")} |`);
  lines.push(`| ${measureHeader.map(() => "---").join(" | ")} |`);
  const formatMeasure = (value: MeasureValue) => (value.value === null ? "n/a" : `${value.value.toFixed(2)} (${value.numerator}/${value.denominator})`);
  for (const fixture of report.fixtures) {
    lines.push(`| ${fixture.fixture_id} | ${RAG_EVAL_MEASURES.map((name) => formatMeasure(fixture.measures[name])).join(" | ")} |`);
  }
  lines.push(`| all | ${RAG_EVAL_MEASURES.map((name) => formatMeasure(report.measure_aggregates[name])).join(" | ")} |`);
  lines.push("");
  lines.push("## Fixture groups");
  lines.push("");
  lines.push("Calls, tokens and duration are the mean per report. Held-out fixtures count in investigation too.");
  lines.push("");
  lines.push("| Group | Fixtures | label_agreement | citation_validity | unsupported_positive_claims | model_calls | tokens | duration_ms |");
  lines.push("| --- | --- | --- | --- | --- | --- | --- | --- |");
  const groupRow = (name: string, count: number, metrics: GroupReport["metrics"], measures: GroupReport["measures"], usage: UsageAggregate) =>
    `| ${[name, count, formatMeasure(measures.label_agreement), formatMetric("citation_validity", metrics.citation_validity), formatMetric("unsupported_positive_claims", metrics.unsupported_positive_claims), ...USAGE_FIELDS.map((field) => usage.per_report[field] ?? "n/a")].join(" | ")} |`;
  for (const name of FIXTURE_GROUPS) {
    const group = report.groups[name];
    if (group) lines.push(groupRow(name, group.fixture_ids.length, group.metrics, group.measures, group.usage));
  }
  lines.push(groupRow("all", report.fixtures.length, report.aggregates, report.measure_aggregates, report.usage));
  lines.push("");
  if (report.investigation?.investigated > 0) {
    lines.push("## Investigations");
    lines.push("");
    lines.push(
      report.mode === "offline"
        ? "Harness checks: the turns are scripted, so these prove the control flow and the counting, not the agent."
        : "toward and away compare a changed label with the fixture's expected labels. kept_first_pass counts rejected, exhausted, timed-out and failed investigations.",
    );
    lines.push("");
    lines.push(`| Group | ${INVESTIGATION_COUNTS.join(" | ")} |`);
    lines.push(`| ${["---", ...INVESTIGATION_COUNTS.map(() => "---")].join(" | ")} |`);
    for (const name of FIXTURE_GROUPS) {
      const group = report.groups[name];
      if (group) lines.push(`| ${name} | ${INVESTIGATION_COUNTS.map((count) => group.investigation[count]).join(" | ")} |`);
    }
    lines.push(`| all | ${INVESTIGATION_COUNTS.map((count) => report.investigation[count]).join(" | ")} |`);
    lines.push("");
  }
  if (report.failures.length > 0) {
    lines.push("## Failures");
    lines.push("");
    for (const failure of report.failures) {
      lines.push(`- **${failure.category}** ${failure.fixture_id}${failure.requirement_id ? ` / ${failure.requirement_id}` : ""}: ${failure.message}`);
    }
    lines.push("");
  }
  const counted = FINDING_CATEGORIES.filter((category) => report.finding_counts[category] > 0);
  if (counted.length > 0) {
    lines.push("## Findings");
    lines.push("");
    lines.push(counted.map((category) => `${category}: ${report.finding_counts[category]}`).join(", "));
    lines.push("");
    for (const fixture of report.fixtures.filter((item) => item.findings.length > 0)) {
      lines.push(`### ${fixture.fixture_id}`);
      lines.push("");
      for (const finding of fixture.findings) {
        lines.push(`- ${finding.fatal ? "**FATAL** " : ""}\`${finding.category}\`${finding.requirement_id ? ` ${finding.requirement_id}` : ""}: ${finding.message}`);
      }
      lines.push("");
    }
  }
  return `${lines.join("\n").trimEnd()}\n`;
}
