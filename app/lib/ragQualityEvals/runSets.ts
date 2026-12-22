import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { readRunDirectory, runDirectoryName, writeRunDirectory, RAG_EVAL_RUNS_DIR, type RawRun } from "./artifacts";
import { RAG_EVAL_COUNT_METRICS, RAG_EVAL_METRICS } from "./fixtureSchema";
import { RAG_EVAL_MEASURES } from "./metrics";
import type { RunProvenance } from "./provenance";
import { USAGE_FIELDS, type RagEvalReport } from "./report";
import { INVESTIGATION_COUNTS } from "./types";

/** Whether a larger value of a metric is better. */
export type MetricDirection = "higher-is-better" | "lower-is-better" | "informational";

/**
 * The comparable core of one run of any evaluation type: per-fixture and aggregate metric values plus the versions
 * that decide whether two runs can be compared at all.
 */
export interface MetricTable {
  evaluation: string;
  run_id: string;
  /** Fixture schema and scorer versions; runs are comparable only when these match. */
  comparability: Record<string, string>;
  directions: Record<string, MetricDirection>;
  fixtures: Record<string, Record<string, number | null>>;
  aggregate: Record<string, number | null>;
  /** Pooled values per fixture group, for evaluations that have groups. */
  groups?: Record<string, Record<string, number | null>>;
  status: "pass" | "fail";
  provenance: RunProvenance;
  /** Configuration the run exercised (models, prompt versions, switches), for the comparison header. */
  configuration: Record<string, unknown>;
}

export interface MetricRange {
  values: Array<number | null>;
  min: number | null;
  median: number | null;
  max: number | null;
}

/** Several runs of one evaluation under one identity, e.g. three repeats of a live decision run. */
export interface RunSetSummary {
  evaluation: string;
  run_id: string;
  repeats: number;
  status: "pass" | "fail";
  comparability: Record<string, string>;
  directions: Record<string, MetricDirection>;
  configuration: Record<string, unknown>;
  provenance: RunProvenance[];
  fixtures: Record<string, Record<string, MetricRange>>;
  aggregate: Record<string, MetricRange>;
  groups?: Record<string, Record<string, MetricRange>>;
}

export function ragEvalMetricTable(report: RagEvalReport): MetricTable {
  return {
    evaluation: `jd-fit-${report.mode}`,
    run_id: report.run_id,
    comparability: { fixture_schema: report.versions.fixture_schema, scorer: report.versions.runner },
    directions: {
      ...Object.fromEntries(RAG_EVAL_METRICS.map((name) => [name, RAG_EVAL_COUNT_METRICS.has(name) ? "lower-is-better" : "higher-is-better"])),
      ...Object.fromEntries(RAG_EVAL_MEASURES.map((name) => [name, "higher-is-better"])),
      // Cost is weighed against the gain by a person, so a costlier candidate is shown but never flagged.
      ...Object.fromEntries(USAGE_FIELDS.map((name) => [name, "informational"])),
      ...Object.fromEntries(INVESTIGATION_COUNTS.map((name) => [name, "informational"])),
    },
    fixtures: Object.fromEntries(
      report.fixtures.map((fixture) => [
        fixture.fixture_id,
        {
          ...Object.fromEntries(RAG_EVAL_METRICS.map((name) => [name, fixture.metrics[name].value])),
          ...Object.fromEntries(RAG_EVAL_MEASURES.map((name) => [name, fixture.measures?.[name]?.value ?? null])),
          ...Object.fromEntries(USAGE_FIELDS.map((name) => [name, fixture.usage?.[name] ?? null])),
          ...Object.fromEntries(INVESTIGATION_COUNTS.map((name) => [name, fixture.investigation?.[name] ?? null])),
        },
      ]),
    ),
    aggregate: {
      ...Object.fromEntries(RAG_EVAL_METRICS.map((name) => [name, report.aggregates[name].value])),
      ...Object.fromEntries(RAG_EVAL_MEASURES.map((name) => [name, report.measure_aggregates?.[name]?.value ?? null])),
      ...Object.fromEntries(USAGE_FIELDS.map((name) => [name, report.usage?.per_report[name] ?? null])),
      ...Object.fromEntries(INVESTIGATION_COUNTS.map((name) => [name, report.investigation?.[name] ?? null])),
    },
    groups: Object.fromEntries(
      Object.entries(report.groups ?? {}).map(([group, values]) => [
        group,
        {
          ...Object.fromEntries(RAG_EVAL_METRICS.map((name) => [name, values.metrics[name].value])),
          ...Object.fromEntries(RAG_EVAL_MEASURES.map((name) => [name, values.measures[name].value])),
          ...Object.fromEntries(USAGE_FIELDS.map((name) => [name, values.usage.per_report[name]])),
          ...Object.fromEntries(INVESTIGATION_COUNTS.map((name) => [name, values.investigation?.[name] ?? null])),
        },
      ]),
    ),
    status: report.status,
    provenance: report.provenance,
    configuration: { jd_fit: report.versions.jd_fit, ceiling: report.ceiling ?? false },
  };
}

function median(sorted: number[]) {
  if (sorted.length === 0) return null;
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : Math.round(((sorted[middle - 1] + sorted[middle]) / 2) * 10_000) / 10_000;
}

export function metricRange(values: Array<number | null>): MetricRange {
  const measured = values.filter((value): value is number => typeof value === "number").sort((left, right) => left - right);
  return {
    values,
    min: measured.length > 0 ? measured[0] : null,
    median: median(measured),
    max: measured.length > 0 ? measured[measured.length - 1] : null,
  };
}

/** Combines one or more runs of the same evaluation into per-metric min, median and max. */
export function summarizeRunSet(tables: MetricTable[], runId = tables[0]?.run_id ?? "empty"): RunSetSummary {
  if (tables.length === 0) throw new Error("A run set needs at least one run.");
  const first = tables[0];
  for (const table of tables) {
    if (table.evaluation !== first.evaluation || JSON.stringify(table.comparability) !== JSON.stringify(first.comparability)) {
      throw new Error("Every run in a run set must be the same evaluation with the same fixture and scorer versions.");
    }
  }
  const metrics = Object.keys(first.directions);
  const fixtureIds = [...new Set(tables.flatMap((table) => Object.keys(table.fixtures)))].sort();
  const groupNames = [...new Set(tables.flatMap((table) => Object.keys(table.groups ?? {})))];
  return {
    evaluation: first.evaluation,
    run_id: runId,
    repeats: tables.length,
    status: tables.every((table) => table.status === "pass") ? "pass" : "fail",
    comparability: first.comparability,
    directions: first.directions,
    configuration: first.configuration,
    provenance: tables.map((table) => table.provenance),
    fixtures: Object.fromEntries(
      fixtureIds.map((fixtureId) => [
        fixtureId,
        Object.fromEntries(metrics.map((name) => [name, metricRange(tables.map((table) => table.fixtures[fixtureId]?.[name] ?? null))])),
      ]),
    ),
    aggregate: Object.fromEntries(metrics.map((name) => [name, metricRange(tables.map((table) => table.aggregate[name] ?? null))])),
    groups: Object.fromEntries(
      groupNames.map((group) => [
        group,
        Object.fromEntries(metrics.map((name) => [name, metricRange(tables.map((table) => table.groups?.[group]?.[name] ?? null))])),
      ]),
    ),
  };
}

function formatValue(value: number | null) {
  return value === null ? "n/a" : Number.isInteger(value) ? String(value) : value.toFixed(2);
}

export function formatRange(range: MetricRange) {
  if (range.min === null) return "n/a";
  return range.min === range.max ? formatValue(range.min) : `${formatValue(range.min)} / ${formatValue(range.median)} / ${formatValue(range.max)}`;
}

export function renderRunSetMarkdown(summary: RunSetSummary) {
  const metrics = Object.keys(summary.directions);
  const lines = [
    `# ${summary.evaluation} run set: ${summary.status.toUpperCase()}`,
    "",
    `- Run: ${summary.run_id}, ${summary.repeats} repeat(s). Ranges read min / median / max.`,
    `- Versions: ${Object.entries(summary.comparability).map(([key, value]) => `${key} ${value}`).join(", ")}`,
    `- Commits: ${[...new Set(summary.provenance.map((entry) => entry.git.commit?.slice(0, 12) ?? "unknown"))].join(", ")}`,
    `- Models: ${[...new Set(summary.provenance.flatMap((entry) => entry.models.map((model) => `${model.configured} -> ${model.reported.join(", ") || "not reported"}`)))].join("; ") || "none called"}`,
    "",
    `| Fixture | ${metrics.join(" | ")} |`,
    `| --- | ${metrics.map(() => "---").join(" | ")} |`,
  ];
  for (const [fixtureId, values] of Object.entries(summary.fixtures)) {
    lines.push(`| ${fixtureId} | ${metrics.map((name) => formatRange(values[name])).join(" | ")} |`);
  }
  for (const [group, values] of Object.entries(summary.groups ?? {})) {
    lines.push(`| group: ${group} | ${metrics.map((name) => formatRange(values[name])).join(" | ")} |`);
  }
  lines.push(`| all | ${metrics.map((name) => formatRange(summary.aggregate[name])).join(" | ")} |`);
  return `${lines.join("\n")}\n`;
}

/**
 * Writes a repeated run as `<root>/<name>/` with `summary.json`, `summary.md` and one run directory per repeat
 * (`repeat-1`, `repeat-2`, ...), each holding its own report and raw outputs.
 */
export function writeRepeatedRunDirectory(input: { runs: Array<{ report: RagEvalReport; raw: RawRun }>; root?: string; label?: string }) {
  const first = input.runs[0].report;
  const directory = join(input.root ?? RAG_EVAL_RUNS_DIR, runDirectoryName(first, input.label));
  mkdirSync(directory, { recursive: true });
  input.runs.forEach((run, index) => writeRunDirectory({ report: run.report, raw: run.raw, root: directory, name: `repeat-${index + 1}` }));
  const summary = summarizeRunSet(input.runs.map((run) => ragEvalMetricTable(run.report)), runDirectoryName(first, input.label));
  writeFileSync(join(directory, "summary.json"), `${JSON.stringify(summary, null, 2)}\n`);
  writeFileSync(join(directory, "summary.md"), renderRunSetMarkdown(summary));
  return directory;
}

/** Reads any run directory as a run set: a single run, or a repeated run's `repeat-*` children. */
export function readRunSet(directory: string, tableOf: (directory: string) => MetricTable = (path) => ragEvalMetricTable(readRunDirectory(path).report)): RunSetSummary {
  const repeats = readdirSync(directory)
    .filter((name) => /^repeat-\d+$/.test(name))
    .sort((left, right) => Number(left.slice(7)) - Number(right.slice(7)));
  if (repeats.length > 0) {
    return summarizeRunSet(repeats.map((name) => tableOf(join(directory, name))), directory.split(/[\\/]/).filter(Boolean).pop());
  }
  if (existsSync(join(directory, "summary.json")) && !existsSync(join(directory, "report.json"))) {
    return JSON.parse(readFileSync(join(directory, "summary.json"), "utf8")) as RunSetSummary;
  }
  return summarizeRunSet([tableOf(directory)], directory.split(/[\\/]/).filter(Boolean).pop());
}
