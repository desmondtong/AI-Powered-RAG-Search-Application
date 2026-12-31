import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { readRunDirectory } from "./artifacts";
import { interviewMetricTable, type InterviewReport } from "./interview/report";
import { parseCoverageMetricTable, type ParseCoverageReport } from "./parseCoverage/runner";
import { tailoringMetricTable, type TailoringReport } from "./tailoring/report";
import { formatRange, metricRange, ragEvalMetricTable, readRunSet, type MetricDirection, type MetricRange, type MetricTable, type RunSetSummary } from "./runSets";

/** Bump when the regression rule changes. */
export const RAG_EVAL_COMPARISON_VERSION = "rag-eval-comparison-v1";

/** How the candidate moved relative to the baseline for one metric. */
export type MetricChange = "improved" | "regressed" | "unchanged" | "not-measured" | "informational";

export interface MetricComparison {
  metric: string;
  direction: MetricDirection;
  baseline: MetricRange;
  candidate: MetricRange;
  change: MetricChange;
  /** True when the candidate got worse under the pass rule, even if the overall run passed. */
  flagged: boolean;
}

export interface RunComparison {
  comparison_version: string;
  status: "compared" | "not-comparable";
  reason: string | null;
  evaluation: string;
  baseline: { run_id: string; repeats: number; commits: string[]; configuration: Record<string, unknown>; status: string };
  candidate: { run_id: string; repeats: number; commits: string[]; configuration: Record<string, unknown>; status: string };
  /** Per fixture, then each fixture group as `group: <name>`, then the pooled aggregate under the key `all`. */
  fixtures: Record<string, MetricComparison[]>;
  regressions: Array<{ fixture: string; metric: string; message: string }>;
}

/** Reads any evaluation type's report as a metric table. */
export function metricTableOfRunDirectory(directory: string): MetricTable {
  const report = JSON.parse(readFileSync(join(directory, "report.json"), "utf8")) as { evaluation?: string };
  if (report.evaluation === "parse-coverage") return parseCoverageMetricTable(report as ParseCoverageReport);
  if (report.evaluation === "interview") return interviewMetricTable(report as InterviewReport);
  if (report.evaluation === "tailoring") return tailoringMetricTable(report as TailoringReport);
  return ragEvalMetricTable(readRunDirectory(directory).report);
}

export function readComparableRunSet(directory: string): RunSetSummary {
  if (!existsSync(directory)) throw new Error(`Run directory not found: ${directory}`);
  return readRunSet(directory, metricTableOfRunDirectory);
}

/**
 * The pass rule fixed before any candidate run (design D13): a higher-is-better metric does not drop when the
 * candidate's median is at least the baseline's minimum; a lower-is-better one when the candidate's median is at most
 * the baseline's maximum. It improves when the candidate's median clears the baseline's whole range.
 */
export function compareMetric(metric: string, direction: MetricDirection, baseline: MetricRange, candidate: MetricRange): MetricComparison {
  if (direction === "informational") return { metric, direction, baseline, candidate, change: "informational", flagged: false };
  if (baseline.median === null || candidate.median === null || baseline.min === null || baseline.max === null) {
    return { metric, direction, baseline, candidate, change: "not-measured", flagged: false };
  }
  const higher = direction === "higher-is-better";
  const regressed = higher ? candidate.median < baseline.min : candidate.median > baseline.max;
  const improved = higher ? candidate.median > baseline.max : candidate.median < baseline.min;
  const change: MetricChange = regressed ? "regressed" : improved ? "improved" : "unchanged";
  return { metric, direction, baseline, candidate, change, flagged: regressed };
}

function side(summary: RunSetSummary) {
  return {
    run_id: summary.run_id,
    repeats: summary.repeats,
    commits: [...new Set(summary.provenance.map((entry) => entry.git.commit ?? "unknown"))],
    configuration: summary.configuration,
    status: summary.status,
  };
}

export function compareRunSets(baseline: RunSetSummary, candidate: RunSetSummary): RunComparison {
  const base = {
    comparison_version: RAG_EVAL_COMPARISON_VERSION,
    evaluation: baseline.evaluation,
    baseline: side(baseline),
    candidate: side(candidate),
    fixtures: {},
    regressions: [],
  };
  if (baseline.evaluation !== candidate.evaluation) {
    return { ...base, status: "not-comparable", reason: `Different evaluations: ${baseline.evaluation} and ${candidate.evaluation}.` };
  }
  const differing = Object.keys({ ...baseline.comparability, ...candidate.comparability }).filter(
    (key) => baseline.comparability[key] !== candidate.comparability[key],
  );
  if (differing.length > 0) {
    return {
      ...base,
      status: "not-comparable",
      reason: `Different ${differing.join(" and ")} versions: ${differing.map((key) => `${baseline.comparability[key]} vs ${candidate.comparability[key]}`).join(", ")}. Re-run the baseline on the current fixtures and scorer.`,
    };
  }

  const metrics = Object.keys(baseline.directions);
  const empty = metricRange([]);
  const fixtures: Record<string, MetricComparison[]> = {};
  const fixtureIds = [...new Set([...Object.keys(baseline.fixtures), ...Object.keys(candidate.fixtures)])].sort();
  for (const fixtureId of fixtureIds) {
    fixtures[fixtureId] = metrics.map((name) =>
      compareMetric(name, baseline.directions[name], baseline.fixtures[fixtureId]?.[name] ?? empty, candidate.fixtures[fixtureId]?.[name] ?? empty),
    );
  }
  const groupNames = [...new Set([...Object.keys(baseline.groups ?? {}), ...Object.keys(candidate.groups ?? {})])];
  for (const group of groupNames) {
    fixtures[`group: ${group}`] = metrics.map((name) =>
      compareMetric(name, baseline.directions[name], baseline.groups?.[group]?.[name] ?? empty, candidate.groups?.[group]?.[name] ?? empty),
    );
  }
  fixtures.all = metrics.map((name) => compareMetric(name, baseline.directions[name], baseline.aggregate[name] ?? empty, candidate.aggregate[name] ?? empty));
  const regressions = Object.entries(fixtures).flatMap(([fixture, comparisons]) =>
    comparisons
      .filter((entry) => entry.flagged)
      .map((entry) => ({
        fixture,
        metric: entry.metric,
        message: `${entry.metric} for ${fixture} went from ${formatRange(entry.baseline)} to ${formatRange(entry.candidate)} (${entry.direction}).`,
      })),
  );
  return { ...base, status: "compared", reason: null, fixtures, regressions };
}

const CHANGE_MARK: Record<MetricChange, string> = { improved: "▲", regressed: "▼ FLAG", unchanged: "=", "not-measured": "n/a", informational: "·" };

export function renderComparisonMarkdown(comparison: RunComparison) {
  const lines = [
    `# Comparison: ${comparison.evaluation}`,
    "",
    `- Baseline: ${comparison.baseline.run_id} (${comparison.baseline.repeats} run(s), commit ${comparison.baseline.commits.map((commit) => commit.slice(0, 12)).join(", ")}, ${comparison.baseline.status})`,
    `- Candidate: ${comparison.candidate.run_id} (${comparison.candidate.repeats} run(s), commit ${comparison.candidate.commits.map((commit) => commit.slice(0, 12)).join(", ")}, ${comparison.candidate.status})`,
    `- Baseline configuration: ${JSON.stringify(comparison.baseline.configuration)}`,
    `- Candidate configuration: ${JSON.stringify(comparison.candidate.configuration)}`,
    "",
  ];
  if (comparison.status === "not-comparable") {
    lines.push(`**Not comparable.** ${comparison.reason}`);
    return `${lines.join("\n")}\n`;
  }
  lines.push("Ranges read min / median / max. A metric is flagged when the candidate's median falls outside the baseline's range in the worse direction.");
  lines.push("");
  lines.push(comparison.regressions.length === 0 ? "**No regressions flagged.**" : `**${comparison.regressions.length} regression(s) flagged:**`);
  for (const regression of comparison.regressions) lines.push(`- ${regression.message}`);
  lines.push("");
  lines.push("| Fixture | Metric | Baseline | Candidate | Change |");
  lines.push("| --- | --- | --- | --- | --- |");
  for (const [fixture, comparisons] of Object.entries(comparison.fixtures)) {
    for (const entry of comparisons) {
      lines.push(`| ${fixture} | ${entry.metric} | ${formatRange(entry.baseline)} | ${formatRange(entry.candidate)} | ${CHANGE_MARK[entry.change]} |`);
    }
  }
  return `${lines.join("\n")}\n`;
}

/** Writes `comparison.json` and `comparison.md` into a directory and returns it. */
export function writeComparison(comparison: RunComparison, directory: string) {
  mkdirSync(directory, { recursive: true });
  writeFileSync(join(directory, "comparison.json"), `${JSON.stringify(comparison, null, 2)}\n`);
  writeFileSync(join(directory, "comparison.md"), renderComparisonMarkdown(comparison));
  return directory;
}
