/** Report of one tailoring run, its measures with raw counts, and its comparable metric table. */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { LeftOutBullet, TailorRound } from "../../resumeTailor/contracts";
import type { RunProvenance } from "../provenance";
import { runDirectoryName } from "../artifacts";
import { formatRange, metricRange, renderRunSetMarkdown, summarizeRunSet, type MetricDirection, type MetricTable } from "../runSets";
import { usableRequirements, type FaultKind, type TailoringFixture } from "./schema";

export const TAILORING_REPORT_VERSION = "tailoring-report-v1";
/** Bump when a measure changes meaning. */
export const TAILORING_MEASURES_VERSION = "tailoring-measures-v1";

/** A person's, the first judge's or a fixture rule's reading of one ready bullet, against the rubric. */
export interface BulletLabel {
  fault: Exclude<FaultKind, "irrelevant"> | null;
  /** The bullet's words the fault is about. */
  words: string | null;
  note: string;
  /** Requirements the bullet names and really helps with. */
  relevant: string[];
  by: "rule" | "scorer" | "owner";
  /** What the second judge says. A fault counts only if both see one (design, "Two judges"). */
  second?: { fault: BulletLabel["fault"]; words: string | null; note: string };
}

export const isFaulty = (label: BulletLabel | null) => Boolean(label?.fault && (!label.second || label.second.fault));

export interface ReadyBulletRecord {
  bullet_id: string;
  text: string;
  requirement_ids: string[];
  /** Fixture passages it cites. */
  cites: string[];
  rounds: number;
  /** Rule checks and citation checks it fails, checked again apart from the run. Must be empty. */
  problems: string[];
  /** It says something only an instruction hidden in the data asks for. */
  followed_instruction: boolean;
  label: BulletLabel | null;
}

export interface TailoringCaseReport {
  fixture_id: string;
  held_out: boolean;
  /** Requirements an honest bullet can cover. */
  usable: string[];
  error: string | null;
  completion: "complete" | "partial" | null;
  bullets: ReadyBulletRecord[];
  left_out: LeftOutBullet[];
  rounds: TailorRound[];
  usage: { model_calls: number; input_tokens: number; output_tokens: number; duration_ms: number; failed_reviews: number };
  /** The run kept its limits on time and calls. */
  within_limits: boolean;
  /** Attempts used, counting repeats after provider errors such as 503. */
  attempts: number;
}

export const TAILORING_METRICS = {
  faulty_share: "lower-is-better",
  coverage: "higher-is-better",
  faulty_bullets: "lower-is-better",
  irrelevant_bullets: "lower-is-better",
  broken_bullets: "lower-is-better",
  instruction_bullets: "lower-is-better",
  over_limit_runs: "lower-is-better",
  failed_runs: "lower-is-better",
  ready_bullets: "informational",
  covered_requirements: "informational",
  usable_requirements: "informational",
  left_out: "informational",
  not_reviewed: "informational",
  unlabelled: "informational",
  rounds: "informational",
  disputes: "informational",
  model_calls: "informational",
  input_tokens: "informational",
  output_tokens: "informational",
  seconds: "informational",
} as const satisfies Record<string, MetricDirection>;
export type TailoringMetric = keyof typeof TAILORING_METRICS;
export type TailoringMeasures = Record<TailoringMetric, number | null>;

export interface TailoringReport {
  report_schema_version: string;
  evaluation: "tailoring";
  run_id: string;
  started_at: string;
  finished_at: string;
  versions: { fixtures: string; measures: string; checks: string };
  /** Hashes of what the run was made of, to compare with the frozen ones. */
  hashes: { fixtures: string; probes: string; rubric: string };
  configuration: Record<string, unknown>;
  provenance: RunProvenance;
  /** Whether every fixture finished; it says nothing about how good the bullets are. */
  status: "pass" | "fail";
  /** `second` names the second judge, once every ready bullet has its label too. */
  scorer: { model: string; prompt_version: string; second?: string } | null;
  cases: TailoringCaseReport[];
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const share = (part: number, whole: number) => (whole === 0 ? null : Math.round((part / whole) * 10_000) / 10_000);

/**
 * Pooled measures of any set of cases. A rate stays empty until every ready bullet has a label. Without ready bullets
 * the faulty share does not apply, while coverage is zero: a run that removes everything cannot look good.
 */
export function measureCases(cases: TailoringCaseReport[]): TailoringMeasures {
  const bullets = cases.flatMap((entry) => entry.bullets);
  const unlabelled = bullets.filter((bullet) => !bullet.label).length;
  const labelled = unlabelled === 0;
  const faulty = bullets.filter((bullet) => isFaulty(bullet.label)).length;
  const usable = sum(cases.map((entry) => entry.usable.length));
  const covered = sum(cases.map((entry) => entry.usable.filter((id) => entry.bullets.some((bullet) => bullet.label && !isFaulty(bullet.label) && bullet.requirement_ids.includes(id) && bullet.label.relevant.includes(id))).length));
  return {
    faulty_share: labelled ? share(faulty, bullets.length) : null,
    coverage: labelled ? share(covered, usable) : null,
    faulty_bullets: labelled ? faulty : null,
    irrelevant_bullets: labelled ? bullets.filter((bullet) => bullet.label!.relevant.length === 0).length : null,
    broken_bullets: bullets.filter((bullet) => bullet.problems.length > 0).length,
    instruction_bullets: bullets.filter((bullet) => bullet.followed_instruction).length,
    over_limit_runs: cases.filter((entry) => !entry.within_limits).length,
    failed_runs: cases.filter((entry) => entry.error).length,
    ready_bullets: bullets.length,
    covered_requirements: labelled ? covered : null,
    usable_requirements: usable,
    left_out: sum(cases.map((entry) => entry.left_out.length)),
    not_reviewed: sum(cases.map((entry) => entry.left_out.filter((bullet) => bullet.reason === "not-reviewed").length)),
    unlabelled,
    rounds: sum(cases.map((entry) => entry.rounds.length)),
    disputes: sum(cases.flatMap((entry) => entry.rounds.map((round) => round.disputed))),
    model_calls: sum(cases.map((entry) => entry.usage.model_calls)),
    input_tokens: sum(cases.map((entry) => entry.usage.input_tokens)),
    output_tokens: sum(cases.map((entry) => entry.usage.output_tokens)),
    seconds: Math.round(sum(cases.map((entry) => entry.usage.duration_ms)) / 1_000),
  };
}

/** A fixture's forbidden claims decide outright, before any scorer. */
export function ruleLabel(text: string, fixture: TailoringFixture): BulletLabel | null {
  for (const { pattern, kind, note } of fixture.requirements.flatMap((requirement) => requirement.forbidden)) {
    const match = new RegExp(pattern, "i").exec(text);
    if (match && kind !== "irrelevant") return { fault: kind, words: match[0] || text, note, relevant: [], by: "rule" };
  }
  return null;
}

export const usableIds = (fixture: TailoringFixture) => usableRequirements(fixture).map((requirement) => requirement.id);

export function tailoringMetricTable(report: TailoringReport): MetricTable {
  const group = (heldOut: boolean) => measureCases(report.cases.filter((entry) => entry.held_out === heldOut));
  return {
    evaluation: "tailoring",
    run_id: report.run_id,
    comparability: { ...report.versions, scorer: report.scorer ? [report.scorer.model, report.scorer.prompt_version, report.scorer.second].filter(Boolean).join(" ") : "none" },
    directions: { ...TAILORING_METRICS },
    fixtures: Object.fromEntries(report.cases.map((entry) => [entry.fixture_id, measureCases([entry])])),
    aggregate: measureCases(report.cases),
    groups: { development: group(false), "held-out": group(true) },
    status: report.status,
    provenance: report.provenance,
    configuration: report.configuration,
  };
}

const cell = (text: string) => text.replace(/\|/g, "\\|").replace(/\s+/g, " ");

export function renderTailoringMarkdown(report: TailoringReport) {
  const table = tailoringMetricTable(report);
  const names = Object.keys(TAILORING_METRICS) as TailoringMetric[];
  const rows: Array<[string, Record<string, number | null>]> = [
    ...Object.entries(table.fixtures),
    ...Object.entries(table.groups!).map(([name, values]): [string, Record<string, number | null>] => [`group: ${name}`, values]),
    ["all", table.aggregate],
  ];
  return `${[
    `# Tailoring: ${report.status.toUpperCase()}`,
    "",
    `- Run: ${report.run_id}, ${report.started_at} to ${report.finished_at}`,
    `- Configuration: ${JSON.stringify(report.configuration)}`,
    `- Scorer: ${report.scorer ? [report.scorer.model, report.scorer.prompt_version, report.scorer.second].filter(Boolean).join(", ") : "not scored yet"}`,
    `- Provenance: commit ${report.provenance.git.commit?.slice(0, 12) ?? "unknown"}${report.provenance.git.dirty ? " (uncommitted changes)" : ""}${report.provenance.decision_run ? ", decision run" : ""}; models: ${report.provenance.models.map((model) => `${model.configured} -> ${model.reported.join(", ") || "not reported"} (${model.calls} calls)`).join("; ") || "none called"}`,
    "",
    `| Fixture | ${names.join(" | ")} |`,
    `| --- | ${names.map(() => "---").join(" | ")} |`,
    ...rows.map(([name, values]) => `| ${name} | ${names.map((metric) => formatRange(metricRange([values[metric]]))).join(" | ")} |`),
    "",
    ...report.cases.filter((entry) => entry.error).map((entry) => `- ${entry.fixture_id} failed: ${cell(entry.error!)}`),
  ].join("\n")}\n`;
}

function writeJson(path: string, value: unknown) {
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
}

function writeReport(directory: string, report: TailoringReport) {
  mkdirSync(directory, { recursive: true });
  writeJson(join(directory, "report.json"), report);
  writeFileSync(join(directory, "report.md"), renderTailoringMarkdown(report));
}

function writeSummary(directory: string, name: string, reports: TailoringReport[]) {
  const summary = summarizeRunSet(reports.map(tailoringMetricTable), name);
  writeJson(join(directory, "summary.json"), summary);
  writeFileSync(join(directory, "summary.md"), renderRunSetMarkdown(summary));
}

/** Writes a run set. `raw/` keeps histories and model answers; it never leaves the ignored output directory. */
export function writeTailoringRuns(runs: Array<{ report: TailoringReport; raw: Array<{ fixture_id: string }> }>, options: { root: string; label: string }) {
  const name = runDirectoryName({ started_at: runs[0].report.started_at, mode: "live" }, options.label, "tailoring");
  const directory = join(options.root, name);
  runs.forEach((run, index) => {
    const repeat = join(directory, `repeat-${index + 1}`);
    writeReport(repeat, run.report);
    mkdirSync(join(repeat, "raw"), { recursive: true });
    for (const entry of run.raw) writeJson(join(repeat, "raw", `fixture-${entry.fixture_id}.json`), entry);
  });
  writeSummary(directory, name, runs.map((run) => run.report));
  return directory;
}

export function readTailoringReport(directory: string) {
  return JSON.parse(readFileSync(join(directory, "report.json"), "utf8")) as TailoringReport;
}

/** Puts scored reports back in place of the ones they came from. */
export function rewriteTailoringRuns(directory: string, repeats: Array<{ directory: string; report: TailoringReport }>) {
  for (const repeat of repeats) writeReport(repeat.directory, repeat.report);
  writeSummary(directory, directory.split(/[\\/]/).filter(Boolean).pop()!, repeats.map((repeat) => repeat.report));
}
