import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { JdFitModelClient } from "../jdFit/generation";
import { identityKey } from "./anchors";
import { buildCorpusIndex, type FixtureCorpusInput } from "./corpusIndex";
import { scoreFixture } from "./metrics";
import { buildRagEvalReport, renderRagEvalMarkdown, type FixtureRunResult, type RagEvalReport } from "./report";
import type { CorpusIndex, FixtureObservation, RagEvalMode } from "./types";
import { RAG_EVAL_OUTPUT_DIR } from "./versions";

/** Default root for run directories, inside the ignored output directory. */
export const RAG_EVAL_RUNS_DIR = join(RAG_EVAL_OUTPUT_DIR, "runs");
/** Committed home for decision runs; only synthetic fixture data may be copied here. */
export const RAG_EVAL_DECISION_RUNS_DIR = join("docs", "evals");

/** One model call as the provider answered it. */
export interface RawModelCall {
  configured: string;
  reported: string | null;
  finish_reason: string | null;
  text: string | null;
}

/** Everything one fixture produced: the JD-fit observation (response, retrieved hits, probe) and every model answer. */
export interface RawFixtureRecord {
  fixture_id: string;
  observation: FixtureObservation;
  model_calls: RawModelCall[];
}

/** Raw outputs of a run, enough to rebuild its ground truth and re-score it without any model or database call. */
export interface RawRun {
  mode: RagEvalMode;
  corpus: FixtureCorpusInput[];
  fixtures: RawFixtureRecord[];
}

/** Rebuilds the corpus inputs (fixture, exports, manifest identities) an index was built from. */
export function corpusInputsFromIndex(index: CorpusIndex): FixtureCorpusInput[] {
  return index.fixtures.map((corpus) => {
    const active = index.revisions.get(identityKey(corpus.active))!.export;
    const latest = corpus.latest_unindexed ? index.revisions.get(identityKey(corpus.latest_unindexed))!.export : null;
    return {
      fixture: corpus.fixture,
      file_name: corpus.file_name,
      active,
      latest_unindexed: latest,
      expected: { active: corpus.active, latest_unindexed: corpus.latest_unindexed },
    };
  });
}

/** Wraps a JD-fit client so every answer's text, finish reason and reported model version are kept. */
export function transcribingModelClient(client: JdFitModelClient, calls: RawModelCall[]): JdFitModelClient {
  return {
    ...client,
    models: {
      ...client.models,
      generateContent: async (request) => {
        const response = await client.models.generateContent(request);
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
}

function pad(value: number) {
  return String(value).padStart(2, "0");
}

/** `YYYYMMDD-HHMM-<type>-<label>` in UTC, from the run's start time. */
export function runDirectoryName(report: Pick<RagEvalReport, "started_at" | "mode">, label = "adhoc", type: string = report.mode) {
  const started = new Date(report.started_at);
  const stamp = `${started.getUTCFullYear()}${pad(started.getUTCMonth() + 1)}${pad(started.getUTCDate())}-${pad(started.getUTCHours())}${pad(started.getUTCMinutes())}`;
  const safeLabel = label.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "") || "adhoc";
  return `${stamp}-${type}-${safeLabel}`;
}

function writeJson(path: string, value: unknown) {
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
}

/** Writes `report.json`, `report.md` and `raw/` (corpus plus one file per fixture) and returns the directory. */
export function writeRunDirectory(input: { report: RagEvalReport; raw: RawRun; root?: string; label?: string; name?: string }) {
  const directory = join(input.root ?? RAG_EVAL_RUNS_DIR, input.name ?? runDirectoryName(input.report, input.label));
  const rawDirectory = join(directory, "raw");
  mkdirSync(rawDirectory, { recursive: true });
  writeJson(join(directory, "report.json"), input.report);
  writeFileSync(join(directory, "report.md"), renderRagEvalMarkdown(input.report));
  writeJson(join(rawDirectory, "corpus.json"), { mode: input.raw.mode, corpus: input.raw.corpus });
  for (const record of input.raw.fixtures) {
    writeJson(join(rawDirectory, `fixture-${record.fixture_id}.json`), record);
  }
  return directory;
}

/** Reads a run directory written by `writeRunDirectory`. */
export function readRunDirectory(directory: string): { report: RagEvalReport; raw: RawRun } {
  const report = JSON.parse(readFileSync(join(directory, "report.json"), "utf8")) as RagEvalReport;
  const rawDirectory = join(directory, "raw");
  const corpus = JSON.parse(readFileSync(join(rawDirectory, "corpus.json"), "utf8")) as { mode: RagEvalMode; corpus: FixtureCorpusInput[] };
  const fixtures = readdirSync(rawDirectory)
    .filter((name) => name.startsWith("fixture-") && name.endsWith(".json"))
    .sort()
    .map((name) => JSON.parse(readFileSync(join(rawDirectory, name), "utf8")) as RawFixtureRecord);
  return { report, raw: { mode: corpus.mode, corpus: corpus.corpus, fixtures } };
}

/**
 * Scores a run again from its raw outputs with the current scorer. Makes no model, database or Storage call, so a
 * changed metric can be applied to recorded runs.
 */
export function rescoreRun(report: RagEvalReport, raw: RawRun): RagEvalReport {
  const index = buildCorpusIndex(raw.corpus);
  const records = new Map(raw.fixtures.map((record) => [record.fixture_id, record]));
  const corpora = [...index.fixtures].sort((left, right) => left.fixture.fixture_id.localeCompare(right.fixture.fixture_id));
  const results: FixtureRunResult[] = corpora.map((corpus) => {
    const record = records.get(corpus.fixture.fixture_id);
    if (!record) throw new Error(`Run is missing raw output for fixture ${corpus.fixture.fixture_id}.`);
    return { corpus, observation: record.observation, score: scoreFixture(corpus, index, record.observation, raw.mode) };
  });
  return buildRagEvalReport({
    mode: raw.mode,
    runId: report.run_id,
    startedAt: Date.parse(report.started_at),
    finishedAt: Date.parse(report.finished_at),
    index,
    results,
    provenance: report.provenance,
  });
}
