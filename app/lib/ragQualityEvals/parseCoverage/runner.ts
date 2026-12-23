import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { extractTextForExperienceSource } from "../../experience/apiService";
import { buildExperienceDraftJson, type PersistedExperienceDraftJson } from "../../experience/draftPersistence";
import { buildExperienceExtractionSnapshot } from "../../experience/extractionSnapshot";
import type { ExtractionSnapshot } from "../../experience/contracts";
import {
  EXPERIENCE_STRUCTURED_MODEL,
  EXPERIENCE_STRUCTURED_PROMPT_VERSION,
  generateValidatedStructuredExperienceDraft,
  getStructuredClient,
  parseThinkingSetting,
  type StructuredGenerationModelClient,
} from "../../experience/structuredGeneration";
import { runDirectoryName, type RawModelCall } from "../artifacts";
import { buildMinimalDocx } from "../../experience/docxWriter";
import { ModelCallRecorder, checkPinnedModels, readGitProvenance, recordingModelClient, type GitProvenance, type RunProvenance } from "../provenance";
import { summarizeRunSet, renderRunSetMarkdown, type MetricTable, type RunSetSummary } from "../runSets";
import { DEFAULT_RETRY_POLICY, withTransientRetry, type RetryPolicy } from "../transient";
import { RAG_EVAL_OUTPUT_DIR } from "../versions";
import { PARSE_COVERAGE_FIXTURE_VERSION, loadParseCoverageFixtures, type ExpectedBlockRole, type ParseCoverageFixture } from "./fixtures";
import {
  PARSE_COVERAGE_DIRECTIONS,
  PARSE_COVERAGE_METRICS,
  PARSE_COVERAGE_SCORER_VERSION,
  aggregateParseCoverage,
  alignBlocks,
  alignRoles,
  scoreParseCoverage,
  type BlockOutcome,
  type ParseCoverageMetric,
  type ParsedDraftCoverage,
} from "./scorer";

export const PARSE_COVERAGE_REPORT_VERSION = "parse-coverage-report-v1";
export const PARSE_COVERAGE_RUNS_DIR = join(RAG_EVAL_OUTPUT_DIR, "runs");
/** Runs over the user's own documents live only here, inside the git-ignored output directory. */
export const PARSE_COVERAGE_PRIVATE_DIR = join(RAG_EVAL_OUTPUT_DIR, "private");

const DOCX_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** A document to parse: a synthetic fixture, or one of the user's files with role labels only. */
export interface ParseCoverageCase {
  case_id: string;
  /** Synthetic fixtures carry paragraphs; private documents carry only bytes and optional roles. */
  fixture: ParseCoverageFixture | null;
  bytes: Buffer;
  roles: ExpectedBlockRole[] | null;
}

/** Settings this run exercised, recorded so runs of different configurations can be compared. */
export interface ParseCoverageConfiguration {
  model: string;
  thinking_budget: string | null;
  prompt_version: string;
  gap_check: string | null;
}

export interface ParseCoverageCaseReport {
  case_id: string;
  status: "scored" | "error";
  error: string | null;
  counts: Record<ExpectedBlockRole, number> | null;
  metrics: Record<ParseCoverageMetric, number | null> | null;
  /** Positions and outcomes only, never block text. */
  blocks: Array<{ position: number; role: ExpectedBlockRole; outcome: BlockOutcome; missed: boolean }>;
  missed_positions: number[];
  gap_check: { attempted: boolean; status: string | null; resolved: number | null } | null;
  predates_dispositions: boolean | null;
  repair_attempted: boolean | null;
  /** Attempts used, counting retries after transient provider errors such as 503. */
  attempts: number;
}

export interface ParseCoverageReport {
  report_schema_version: string;
  evaluation: "parse-coverage";
  run_id: string;
  private: boolean;
  started_at: string;
  finished_at: string;
  versions: { fixtures: string; scorer: string; report_schema: string };
  configuration: ParseCoverageConfiguration;
  provenance: RunProvenance;
  status: "pass" | "fail";
  cases: ParseCoverageCaseReport[];
  aggregate: Record<ParseCoverageMetric, number | null>;
}

export interface ParseCoverageRawCase {
  case_id: string;
  model_calls: RawModelCall[];
  draft_json: PersistedExperienceDraftJson | null;
  snapshot_blocks: ExtractionSnapshot["blocks"];
  error: string | null;
}

export interface ParseCoverageDependencies {
  client: StructuredGenerationModelClient;
  now: () => number;
  git: GitProvenance;
  configuration: ParseCoverageConfiguration;
  retry?: RetryPolicy;
}

export function configurationFromEnv(env: Record<string, string | undefined> = process.env): ParseCoverageConfiguration {
  return {
    model: EXPERIENCE_STRUCTURED_MODEL,
    thinking_budget: env.EXPERIENCE_STRUCTURED_THINKING_BUDGET?.trim() || null,
    prompt_version: EXPERIENCE_STRUCTURED_PROMPT_VERSION,
    gap_check: env.EXPERIENCE_STRUCTURED_GAP_CHECK?.trim() || null,
  };
}

export function syntheticCases(fixtures = loadParseCoverageFixtures()): ParseCoverageCase[] {
  return fixtures.map((fixture) => ({
    case_id: fixture.fixture_id,
    fixture,
    bytes: buildMinimalDocx(fixture.blocks.map((block) => block.text)),
    roles: fixture.blocks.map((block) => block.role),
  }));
}

/**
 * Reads the user's DOCX files from a directory. Optional `labels.json` maps a file name to 1-based positions of
 * structural and metadata blocks, e.g. `{ "cv.docx": { "structural": [1, 4], "metadata": [2, 3] } }`; every other
 * block is expected to be content. A file without a label entry has every block treated as content.
 */
export function privateCases(directory: string): ParseCoverageCase[] {
  let labels: Record<string, { structural?: number[]; metadata?: number[] }> = {};
  try {
    labels = JSON.parse(readFileSync(join(directory, "labels.json"), "utf8"));
  } catch {
    labels = {};
  }
  return readdirSync(directory)
    .filter((name) => name.toLowerCase().endsWith(".docx"))
    .sort()
    .map((name, index) => {
      const label = labels[name];
      const roles = label
        ? (position: number): ExpectedBlockRole =>
            label.structural?.includes(position) ? "structural" : label.metadata?.includes(position) ? "metadata" : "content"
        : null;
      return {
        case_id: `private-${String(index + 1).padStart(2, "0")}`,
        fixture: null,
        bytes: readFileSync(join(directory, name)),
        roles: roles ? Array.from({ length: 500 }, (_, position) => roles(position + 1)) : null,
      };
    });
}

async function parseCase(testCase: ParseCoverageCase, dependencies: ParseCoverageDependencies, calls: RawModelCall[]) {
  const extracted = await extractTextForExperienceSource(testCase.bytes, {
    kind: "docx",
    extension: "docx",
    fileName: `${testCase.case_id}.docx`,
    fileType: DOCX_TYPE,
    byteLength: testCase.bytes.length,
    compressedBytes: testCase.bytes.length,
    expandedBytes: null,
  });
  const snapshot = buildExperienceExtractionSnapshot({
    sourceId: `parse-coverage-${testCase.case_id}`,
    extractionSnapshotId: `parse-coverage-${testCase.case_id}-snapshot`,
    originalFileName: `${testCase.case_id}.docx`,
    originalFileType: DOCX_TYPE,
    byteSha256: "sha256:parse-coverage",
    segments: extracted.segments,
    warnings: extracted.warnings,
  });
  const client: StructuredGenerationModelClient = {
    models: {
      generateContent: async (request) => {
        const response = await dependencies.client.models.generateContent(request);
        const reported = (response as { modelVersion?: unknown }).modelVersion;
        calls.push({
          configured: request.model,
          reported: typeof reported === "string" ? reported : null,
          finish_reason: response.candidates?.[0]?.finishReason ?? null,
          text: typeof response.text === "string" ? response.text : null,
        });
        return response;
      },
    },
  };
  const generated = await generateValidatedStructuredExperienceDraft(
    {
      snapshot,
      revisionId: `parse-coverage-${testCase.case_id}-revision`,
      model: dependencies.configuration.model,
      thinking: parseThinkingSetting(dependencies.configuration.thinking_budget ?? undefined),
      gapCheck: (dependencies.configuration.gap_check ?? "on").toLowerCase() !== "off",
      now: dependencies.now,
    },
    client,
  );
  const draftJson = buildExperienceDraftJson({
    sourceId: snapshot.source_id,
    executionToken: "parse-coverage",
    snapshot,
    draft: generated.draft,
    generation: generated.generation,
    repairAttempted: generated.repairAttempted,
    gapCheck: generated.gapCheck,
    parseWarnings: generated.warnings,
  });
  return { snapshot, draftJson, repairAttempted: generated.repairAttempted };
}

/** Coverage fields of a persisted draft, whether or not it predates block dispositions. */
export function draftCoverage(snapshot: Pick<ExtractionSnapshot, "blocks">, draftJson: PersistedExperienceDraftJson): ParsedDraftCoverage {
  const coverage = draftJson.omitted_block_coverage as PersistedExperienceDraftJson["omitted_block_coverage"] & {
    structuralBlocks?: string[];
    excludedBlocks?: string[];
  };
  // A version 1 draft cannot carry dispositions, whatever its coverage report lists.
  const predatesDispositions = draftJson.canonical_revision.schema_version === "1";
  return {
    blocks: snapshot.blocks,
    unreferencedBlocks: coverage.unreferencedBlocks,
    structuralBlocks: predatesDispositions ? undefined : coverage.structuralBlocks,
    excludedBlocks: predatesDispositions ? undefined : coverage.excludedBlocks,
    checkpoints: draftJson.parsing_checkpoints as ParsedDraftCoverage["checkpoints"],
  };
}

/**
 * Parses every case in memory with the configured parse model and scores coverage. Makes model calls only: no
 * Supabase, Storage or other write.
 */
export async function runParseCoverage(cases: ParseCoverageCase[], dependencies: ParseCoverageDependencies, options: { private: boolean; decisionRun: boolean; label?: string }) {
  const recorder = new ModelCallRecorder();
  const client = recordingModelClient(dependencies.client, recorder);
  const startedAt = dependencies.now();
  const caseReports: ParseCoverageCaseReport[] = [];
  const raw: ParseCoverageRawCase[] = [];
  const scores = [];
  for (const testCase of cases) {
    const calls: RawModelCall[] = [];
    let attempts = 1;
    try {
      const outcome = await withTransientRetry((attempt) => {
        attempts = attempt;
        return parseCase(testCase, { ...dependencies, client }, calls);
      }, dependencies.retry ?? DEFAULT_RETRY_POLICY);
      const parsed = outcome.value;
      const coverage = draftCoverage(parsed.snapshot, parsed.draftJson);
      const aligned = testCase.fixture ? alignBlocks(testCase.fixture, coverage) : alignRoles(testCase.roles ?? [], coverage);
      const score = scoreParseCoverage(aligned, coverage);
      scores.push(score);
      caseReports.push({
        case_id: testCase.case_id,
        status: "scored",
        error: null,
        counts: score.counts,
        metrics: score.metrics,
        blocks: score.blocks,
        missed_positions: score.missed_positions,
        gap_check: score.gap_check,
        predates_dispositions: score.predates_dispositions,
        repair_attempted: parsed.repairAttempted,
        attempts,
      });
      raw.push({ case_id: testCase.case_id, model_calls: calls, draft_json: parsed.draftJson, snapshot_blocks: parsed.snapshot.blocks, error: null });
    } catch (error) {
      const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
      caseReports.push({
        case_id: testCase.case_id,
        status: "error",
        error: message,
        counts: null,
        metrics: null,
        blocks: [],
        missed_positions: [],
        gap_check: null,
        predates_dispositions: null,
        repair_attempted: null,
        attempts,
      });
      raw.push({ case_id: testCase.case_id, model_calls: calls, draft_json: null, snapshot_blocks: [], error: message });
    }
  }
  const finishedAt = dependencies.now();
  const report: ParseCoverageReport = {
    report_schema_version: PARSE_COVERAGE_REPORT_VERSION,
    evaluation: "parse-coverage",
    run_id: `parse-coverage-${new Date(startedAt).toISOString().replace(/[-:.]/g, "")}`,
    private: options.private,
    started_at: new Date(startedAt).toISOString(),
    finished_at: new Date(finishedAt).toISOString(),
    versions: { fixtures: options.private ? "private" : PARSE_COVERAGE_FIXTURE_VERSION, scorer: PARSE_COVERAGE_SCORER_VERSION, report_schema: PARSE_COVERAGE_REPORT_VERSION },
    configuration: dependencies.configuration,
    provenance: { git: dependencies.git, decision_run: options.decisionRun, models: recorder.snapshot() },
    status: caseReports.every((entry) => entry.status === "scored") ? "pass" : "fail",
    cases: caseReports,
    aggregate: aggregateParseCoverage(scores),
  };
  return { report, raw };
}

export function parseCoverageMetricTable(report: ParseCoverageReport): MetricTable {
  return {
    evaluation: report.private ? "parse-coverage-private" : "parse-coverage",
    run_id: report.run_id,
    comparability: { fixtures: report.versions.fixtures, scorer: report.versions.scorer },
    directions: { ...PARSE_COVERAGE_DIRECTIONS },
    fixtures: Object.fromEntries(
      report.cases.map((entry) => [entry.case_id, Object.fromEntries(PARSE_COVERAGE_METRICS.map((name) => [name, entry.metrics?.[name] ?? null]))]),
    ),
    aggregate: { ...report.aggregate },
    status: report.status,
    provenance: report.provenance,
    configuration: { ...report.configuration },
  };
}

export function renderParseCoverageMarkdown(report: ParseCoverageReport) {
  const lines = [
    `# Parse coverage${report.private ? " (private documents)" : ""}: ${report.status.toUpperCase()}`,
    "",
    `- Run: ${report.run_id}, ${report.started_at} to ${report.finished_at}`,
    `- Configuration: model ${report.configuration.model}, thinking budget ${report.configuration.thinking_budget ?? "unset"}, prompt ${report.configuration.prompt_version}, gap check ${report.configuration.gap_check ?? "unset"}`,
    `- Versions: fixtures ${report.versions.fixtures}, scorer ${report.versions.scorer}`,
    `- Provenance: commit ${report.provenance.git.commit?.slice(0, 12) ?? "unknown"}${report.provenance.git.dirty ? " (uncommitted changes)" : ""}${report.provenance.decision_run ? ", decision run" : ""}; models: ${report.provenance.models.map((entry) => `${entry.configured} -> ${entry.reported.join(", ") || "not reported"} (${entry.calls} calls)`).join("; ") || "none called"}`,
    "",
    `| Case | ${PARSE_COVERAGE_METRICS.join(" | ")} | missed positions |`,
    `| --- | ${PARSE_COVERAGE_METRICS.map(() => "---").join(" | ")} | --- |`,
  ];
  const format = (value: number | null | undefined) => (value === null || value === undefined ? "n/a" : Number.isInteger(value) ? String(value) : value.toFixed(2));
  for (const entry of report.cases) {
    if (entry.status === "error") {
      lines.push(`| ${entry.case_id} | ${PARSE_COVERAGE_METRICS.map(() => "error").join(" | ")} | ${entry.error} |`);
      continue;
    }
    lines.push(`| ${entry.case_id} | ${PARSE_COVERAGE_METRICS.map((name) => format(entry.metrics?.[name])).join(" | ")} | ${entry.missed_positions.map((position) => `b${position}`).join(", ") || "none"} |`);
  }
  lines.push(`| all | ${PARSE_COVERAGE_METRICS.map((name) => format(report.aggregate[name])).join(" | ")} | |`);
  return `${lines.join("\n")}\n`;
}

/** Writes one run as `report.json`, `report.md` and `raw/` under `<root>/<name>`. */
export function writeParseCoverageRun(input: { report: ParseCoverageReport; raw: ParseCoverageRawCase[]; root: string; name: string }) {
  const directory = join(input.root, input.name);
  mkdirSync(join(directory, "raw"), { recursive: true });
  writeFileSync(join(directory, "report.json"), `${JSON.stringify(input.report, null, 2)}\n`);
  writeFileSync(join(directory, "report.md"), renderParseCoverageMarkdown(input.report));
  for (const entry of input.raw) {
    writeFileSync(join(directory, "raw", `case-${entry.case_id}.json`), `${JSON.stringify(entry, null, 2)}\n`);
  }
  return directory;
}

/** Writes one run, or a run set of `repeat-N` runs with `summary.json` and `summary.md`, and returns its path. */
export function writeParseCoverageRuns(runs: Array<{ report: ParseCoverageReport; raw: ParseCoverageRawCase[] }>, options: { root: string; label: string }) {
  const name = runDirectoryName({ started_at: runs[0].report.started_at, mode: "live" }, options.label, runs[0].report.private ? "parse-coverage-private" : "parse-coverage");
  if (runs.length === 1) return writeParseCoverageRun({ ...runs[0], root: options.root, name });
  const directory = join(options.root, name);
  runs.forEach((run, index) => writeParseCoverageRun({ ...run, root: directory, name: `repeat-${index + 1}` }));
  const summary: RunSetSummary = summarizeRunSet(runs.map((run) => parseCoverageMetricTable(run.report)), name);
  writeFileSync(join(directory, "summary.json"), `${JSON.stringify(summary, null, 2)}\n`);
  writeFileSync(join(directory, "summary.md"), renderRunSetMarkdown(summary));
  return directory;
}

/** Refuses moving aliases in decision runs; returns warnings for ad hoc runs. */
export function checkParseCoverageModels(configuration: ParseCoverageConfiguration, decisionRun: boolean) {
  return checkPinnedModels([{ setting: "EXPERIENCE_STRUCTURED_MODEL", model: configuration.model }], decisionRun);
}

export function defaultParseCoverageDependencies(): ParseCoverageDependencies {
  return { client: getStructuredClient(), now: Date.now, git: readGitProvenance(), configuration: configurationFromEnv() };
}
