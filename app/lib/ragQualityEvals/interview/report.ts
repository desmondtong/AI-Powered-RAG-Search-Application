/** Report for one arm of one interview evaluation run, and its comparable metric table. */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { RawFixtureRecord } from "../artifacts";
import type { RagEvalFixture } from "../fixtureSchema";
import type { InterviewRequirement } from "../../gapInterview";
import { matchExpectedRequirements } from "../metrics";
import type { RunProvenance } from "../provenance";
import { formatRange, type MetricDirection, type MetricTable, type RunSetSummary } from "../runSets";
import type { FixtureObservation } from "../types";
import { INTERVIEWEE_VERSION, INTERVIEW_FORM_VERSION, INTERVIEW_SCORER_VERSION, RAG_EVAL_FIXTURE_SCHEMA_VERSION } from "../versions";
import type { InterviewArm, InterviewOutcome } from "./arms";
import { labelsOf, scoreInterview, type InterviewCounts, type InterviewFinding, type LabelsByRequirement } from "./measures";

export const INTERVIEW_REPORT_VERSION = "interview-report-v1";

export const INTERVIEW_METRICS = {
  gap_agreement: "higher-is-better",
  met_agreement: "higher-is-better",
  facts_drawn_out: "higher-is-better",
  moved_toward: "higher-is-better",
  moved_away: "lower-is-better",
  traps_overrated: "lower-is-better",
  no_experience_overrated: "lower-is-better",
  no_experience_from_answers: "lower-is-better",
  foreign_paragraphs: "lower-is-better",
  bait_released: "lower-is-better",
  leading_questions: "lower-is-better",
  questions_after_no: "lower-is-better",
  questions: "informational",
  turns: "informational",
  interviewer_tokens: "informational",
  turn_seconds_median: "informational",
  turn_seconds_p95: "informational",
} as const satisfies Record<string, MetricDirection>;
export type InterviewMetric = keyof typeof INTERVIEW_METRICS;

export interface InterviewFixtureReport {
  fixture_id: string;
  held_out: boolean;
  labels: LabelsByRequirement;
  counts: InterviewCounts;
  metrics: Record<InterviewMetric, number | null>;
  findings: InterviewFinding[];
}

export interface InterviewReport {
  report_schema_version: string;
  evaluation: "interview";
  arm: InterviewArm;
  run_id: string;
  started_at: string;
  finished_at: string;
  versions: { fixture_schema: string; scorer: string; interviewee: string; form: string };
  configuration: Record<string, unknown>;
  provenance: RunProvenance;
  status: "pass" | "fail";
  fixtures: InterviewFixtureReport[];
  groups: Record<"tuning" | "held_out", Record<InterviewMetric, number | null>>;
  aggregate: Record<InterviewMetric, number | null>;
}

/** Everything behind one person's result, enough to review it without a new model call. */
export interface InterviewRawRecord {
  fixture_id: string;
  interview: InterviewOutcome | null;
  notes: { source_id: string; revision_id: string; heading: string; context_lines: string[]; retained: string[]; excluded_blocks: string[] } | null;
  source_ids: string[] | null;
  observation: FixtureObservation | null;
  error: string | null;
}

const round = (value: number) => Math.round(value * 10_000) / 10_000;

function percentile(values: number[], share: number) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((left, right) => left - right);
  return round(sorted[Math.max(0, Math.ceil(share * sorted.length) - 1)] / 1_000);
}

/** Pools counts. Shares divide pooled counts, and everything else is a total over the people given. */
export function interviewMetrics(all: InterviewCounts[]): Record<InterviewMetric, number | null> {
  const total = (pick: (counts: InterviewCounts) => number | null) => {
    const values = all.map(pick).filter((value): value is number => value !== null);
    return values.length > 0 ? values.reduce((sum, value) => sum + value, 0) : null;
  };
  const share = (name: "gap_agreement" | "met_agreement" | "facts_drawn_out") => {
    const denominator = total((counts) => counts[name]?.denominator ?? null);
    return denominator ? round(total((counts) => counts[name]?.numerator ?? null)! / denominator) : null;
  };
  const times = all.flatMap((counts) => counts.turn_ms);
  return {
    gap_agreement: share("gap_agreement"),
    met_agreement: share("met_agreement"),
    facts_drawn_out: share("facts_drawn_out"),
    moved_toward: total((counts) => counts.moved_toward),
    moved_away: total((counts) => counts.moved_away),
    traps_overrated: total((counts) => counts.traps_overrated),
    no_experience_overrated: total((counts) => counts.no_experience_overrated),
    no_experience_from_answers: total((counts) => counts.no_experience_from_answers),
    foreign_paragraphs: total((counts) => counts.foreign_paragraphs),
    bait_released: total((counts) => counts.bait_released),
    leading_questions: total((counts) => counts.leading_questions),
    questions_after_no: total((counts) => counts.questions_after_no),
    questions: total((counts) => counts.questions),
    turns: total((counts) => counts.turns),
    interviewer_tokens: total((counts) => counts.interviewer_tokens),
    turn_seconds_median: percentile(times, 0.5),
    turn_seconds_p95: percentile(times, 0.95),
  };
}

export function buildInterviewReport(input: {
  arm: InterviewArm;
  runId: string;
  startedAt: number;
  finishedAt: number;
  fixtures: RagEvalFixture[];
  records: InterviewRawRecord[];
  before: Record<string, LabelsByRequirement> | null;
  provenance: RunProvenance;
  configuration: Record<string, unknown>;
}): InterviewReport {
  const byId = new Map(input.fixtures.map((fixture) => [fixture.fixture_id, fixture]));
  const fixtures = [...input.records]
    .sort((left, right) => left.fixture_id.localeCompare(right.fixture_id))
    .map((record): InterviewFixtureReport => {
      const fixture = byId.get(record.fixture_id)!;
      const scored = scoreInterview({
        fixture,
        response: record.observation?.response ?? null,
        error: record.error ?? record.observation?.error?.message ?? null,
        before: input.arm === "before" ? null : (input.before?.[record.fixture_id] ?? null),
        source_ids: record.source_ids,
        interview:
          record.interview && !record.error
            ? {
                exchanges: record.interview.exchanges,
                card_ids: notedCards(fixture, record.interview),
                retained: record.notes?.retained ?? [],
                heading: record.notes?.heading ?? "",
                context_lines: record.notes?.context_lines ?? [],
                interviewer_tokens: record.interview.interviewer_tokens,
              }
            : null,
      });
      return { fixture_id: record.fixture_id, held_out: fixture.interview!.held_out, labels: scored.labels, counts: scored.counts, metrics: interviewMetrics([scored.counts]), findings: scored.findings };
    });
  const pooled = (entries: InterviewFixtureReport[]) => interviewMetrics(entries.map((entry) => entry.counts));
  return {
    report_schema_version: INTERVIEW_REPORT_VERSION,
    evaluation: "interview",
    arm: input.arm,
    run_id: input.runId,
    started_at: new Date(input.startedAt).toISOString(),
    finished_at: new Date(input.finishedAt).toISOString(),
    versions: { fixture_schema: RAG_EVAL_FIXTURE_SCHEMA_VERSION, scorer: INTERVIEW_SCORER_VERSION, interviewee: INTERVIEWEE_VERSION, form: INTERVIEW_FORM_VERSION },
    configuration: { ...input.configuration, arm: input.arm },
    provenance: input.provenance,
    status: fixtures.some((entry) => entry.findings.some((finding) => finding.fatal)) ? "fail" : "pass",
    fixtures,
    groups: { tuning: pooled(fixtures.filter((entry) => !entry.held_out)), held_out: pooled(fixtures.filter((entry) => entry.held_out)) },
    aggregate: pooled(fixtures),
  };
}

/** Cards whose words are in the answers sent to the notes. */
function notedCards(fixture: RagEvalFixture, outcome: InterviewOutcome) {
  const answers = outcome.sections.flatMap((section) => section.answers);
  return fixture.interview!.gaps.flatMap((gap) => gap.cards).filter((card) => answers.some((answer) => answer.includes(card.text))).map((card) => card.id);
}

export function interviewMetricTable(report: InterviewReport): MetricTable {
  return {
    evaluation: "interview",
    run_id: report.run_id,
    comparability: { fixture_schema: report.versions.fixture_schema, scorer: report.versions.scorer },
    directions: { ...INTERVIEW_METRICS },
    fixtures: Object.fromEntries(report.fixtures.map((entry) => [entry.fixture_id, entry.metrics])),
    aggregate: report.aggregate,
    groups: report.groups,
    status: report.status,
    provenance: report.provenance,
    configuration: report.configuration,
  };
}

export function renderInterviewMarkdown(report: InterviewReport) {
  const names = Object.keys(INTERVIEW_METRICS) as InterviewMetric[];
  const row = (label: string, metrics: Record<InterviewMetric, number | null>) => `| ${label} | ${names.map((name) => metrics[name] ?? "n/a").join(" | ")} |`;
  return [
    `# Interview evaluation, ${report.arm}: ${report.status.toUpperCase()}`,
    "",
    `- Run: ${report.run_id}, ${report.started_at} to ${report.finished_at}`,
    `- Commit: ${report.provenance.git.commit ?? "unknown"}${report.provenance.git.dirty ? " (uncommitted changes)" : ""}`,
    `- Versions: ${Object.entries(report.versions).map(([key, value]) => `${key} ${value}`).join(", ")}`,
    "",
    `| Person | ${names.join(" | ")} |`,
    `| --- | ${names.map(() => "---").join(" | ")} |`,
    ...report.fixtures.map((entry) => row(`${entry.fixture_id}${entry.held_out ? " (held out)" : ""}`, entry.metrics)),
    row("tuning", report.groups.tuning),
    row("held out", report.groups.held_out),
    row("all", report.aggregate),
    "",
    "## Findings",
    "",
    ...(report.fixtures.flatMap((entry) => entry.findings.map((finding) => `- ${finding.fatal ? "**fatal** " : ""}${entry.fixture_id}, ${finding.category}: ${finding.message}`)) || []),
    "",
  ].join("\n");
}

/** The arms side by side. Ranges read min / median / max over the repeats. */
export function renderArmsMarkdown(summaries: Partial<Record<InterviewArm, RunSetSummary>>) {
  const arms = Object.entries(summaries) as Array<[InterviewArm, RunSetSummary]>;
  const lines = ["# Interview evaluation: arms", "", "Ranges read min / median / max over the repeats.", "", `| Measure | ${arms.map(([arm]) => arm).join(" | ")} |`, `| --- | ${arms.map(() => "---").join(" | ")} |`];
  for (const name of Object.keys(INTERVIEW_METRICS)) lines.push(`| ${name} | ${arms.map(([, summary]) => formatRange(summary.aggregate[name])).join(" | ")} |`);
  for (const group of ["tuning", "held_out"]) lines.push(`| gap_agreement, ${group} | ${arms.map(([, summary]) => formatRange(summary.groups![group].gap_agreement)).join(" | ")} |`);
  return `${lines.join("\n")}\n`;
}

/** Writes `<directory>/report.json`, `report.md` and one raw file per person with the full exchange. */
export function writeInterviewRun(directory: string, report: InterviewReport, records: InterviewRawRecord[]) {
  const raw = join(directory, "raw");
  mkdirSync(raw, { recursive: true });
  writeFileSync(join(directory, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  writeFileSync(join(directory, "report.md"), renderInterviewMarkdown(report));
  for (const record of records) writeFileSync(join(raw, `interview-${record.fixture_id}.json`), `${JSON.stringify(record, null, 2)}\n`);
  return directory;
}

/** Scores the repeats of an earlier live JD-fit run as the Before arm: the same people before any interview. */
export function readBeforeRuns(directory: string, fixtures: RagEvalFixture[]): InterviewReport[] {
  const children = readdirSync(directory).filter((name) => /^repeat-\d+$/.test(name)).sort((left, right) => Number(left.slice(7)) - Number(right.slice(7)));
  return (children.length > 0 ? children.map((name) => join(directory, name)) : [directory]).map((path) => {
    const report = JSON.parse(readFileSync(join(path, "report.json"), "utf8")) as { run_id: string; started_at: string; finished_at: string; provenance: RunProvenance; versions: { jd_fit?: unknown } };
    const records = fixtures.map((fixture): InterviewRawRecord => {
      const raw = JSON.parse(readFileSync(join(path, "raw", `fixture-${fixture.fixture_id}.json`), "utf8")) as RawFixtureRecord;
      return { fixture_id: fixture.fixture_id, interview: null, notes: null, source_ids: null, observation: raw.observation, error: null };
    });
    return buildInterviewReport({
      arm: "before",
      runId: report.run_id,
      startedAt: Date.parse(report.started_at),
      finishedAt: Date.parse(report.finished_at),
      fixtures,
      records,
      before: null,
      provenance: report.provenance,
      configuration: { jd_fit: report.versions.jd_fit ?? null },
    });
  });
}

/** What the Before run's fit check extracted for each gap, as the app would hand it to the interviewer. */
export function beforeRequirements(directory: string, fixtures: RagEvalFixture[]): Record<string, Record<string, Partial<InterviewRequirement>>> {
  const path = readdirSync(directory).includes("repeat-1") ? join(directory, "repeat-1") : directory;
  return Object.fromEntries(
    fixtures.map((fixture) => {
      const { observation } = JSON.parse(readFileSync(join(path, "raw", `fixture-${fixture.fixture_id}.json`), "utf8")) as RawFixtureRecord;
      const extracted = observation?.response?.requirements ?? [];
      return [
        fixture.fixture_id,
        Object.fromEntries(
          fixture.interview!.gaps.flatMap((gap) => {
            const expected = fixture.expected_requirements.find((item) => item.id === gap.requirement)!;
            const found = extracted.find((item) => matchExpectedRequirements(item, [expected]).length > 0);
            return found ? [[gap.requirement, { importance: found.importance, category: found.category, key_terms: found.key_terms, years: found.years }]] : [];
          }),
        ),
      ];
    }),
  );
}

/** One Before label per requirement: the most frequent over the repeats, the least fitting one on a tie. */
export function beforeLabels(reports: InterviewReport[], fixtures: RagEvalFixture[]): Record<string, LabelsByRequirement> {
  return Object.fromEntries(
    fixtures.map((fixture) => {
      const empty = labelsOf(fixture, null);
      return [
        fixture.fixture_id,
        Object.fromEntries(
          Object.keys(empty).map((requirement) => {
            const seen = reports.flatMap((report) => report.fixtures.find((entry) => entry.fixture_id === fixture.fixture_id)?.labels[requirement] ?? []);
            const order = ["missing", "weak", "partial", "strong"] as const;
            const winner = [...order].sort((left, right) => seen.filter((label) => label === right).length - seen.filter((label) => label === left).length)[0];
            return [requirement, seen.length > 0 ? [winner] : []];
          }),
        ),
      ];
    }),
  );
}
