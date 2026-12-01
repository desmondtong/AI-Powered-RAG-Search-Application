import { createHash } from "node:crypto";
import { canonicalStringify } from "../experience/contracts";
import { JdFitError } from "../jdFit/contracts";
import { evaluateJobDescription } from "../jdFit/evaluate";
import type { JdFitModelClient } from "../jdFit/generation";
import type { JdFitLabelLookup, JdFitSearch } from "../jdFit/retrieval";
import { OFFLINE_CLOCK_MS, RagEvalConfigurationError, countingModelClient, createOfflineDependencies, recordingSearch } from "./adapters";
import { identityKey } from "./anchors";
import { corpusInputsFromIndex, transcribingModelClient, type RawFixtureRecord, type RawModelCall, type RawRun } from "./artifacts";
import { buildOfflineCorpusIndex } from "./corpusIndex";
import type { RagEvalFixture } from "./fixtureSchema";
import { scoreFixture } from "./metrics";
import { ModelCallRecorder, readGitProvenance, recordingModelClient, type GitProvenance } from "./provenance";
import { buildRagEvalReport, type FixtureRunResult, type RagEvalReport } from "./report";
import type { CorpusIndex, FixtureCorpus, FixtureObservation, RagEvalMode, SourceSelectionProbe } from "./types";
import { DEFAULT_RETRY_POLICY, withTransientRetry, type RetryPolicy } from "./transient";
import { RAG_EVAL_RUNNER_VERSION } from "./versions";

export interface FixtureRunDependencies {
  client: JdFitModelClient;
  search: JdFitSearch;
  /** Citation label lookup. Offline runs must inject one; live runs default to the read-only Supabase lookup. */
  labelLookup?: JdFitLabelLookup;
  now?: () => number;
  model?: string;
}

export interface RunRagEvalInput {
  mode: RagEvalMode;
  index: CorpusIndex;
  /** Supplies JD-fit dependencies per fixture. Offline runs must inject both a client and a search. */
  dependenciesFor: (corpus: FixtureCorpus) => FixtureRunDependencies;
  /** Clock for report timestamps. */
  clock: () => number;
  runId: string;
  /** Defaults to the current checkout. Tests inject a fixed value. */
  git?: GitProvenance;
  decisionRun?: boolean;
  /** Receives the raw outputs (corpus, observations, model answers) once the run finishes. */
  onRaw?: (raw: RawRun) => void;
  /** Live runs retry a fixture after a transient provider error (503, 429); offline runs never retry. */
  retry?: RetryPolicy;
}

function errorSummary(error: unknown) {
  if (error instanceof JdFitError) return { code: error.code, message: error.message };
  if (error instanceof Error) return { code: error.name || "Error", message: error.message };
  return { code: "unknown-error", message: String(error) };
}

async function probeSourceSelection(corpus: FixtureCorpus, dependencies: FixtureRunDependencies): Promise<SourceSelectionProbe> {
  const recorder = recordingSearch(dependencies.search);
  const counter = countingModelClient(dependencies.client);
  try {
    await evaluateJobDescription(
      { jdText: corpus.fixture.jd_text, sourceIds: [corpus.source_id] },
      { client: counter.client, search: recorder.search, labelLookup: dependencies.labelLookup, now: dependencies.now, model: dependencies.model },
    );
    return { rejected: false, error_code: null, search_calls: recorder.calls.length, model_calls: counter.count };
  } catch (error) {
    return {
      rejected: true,
      error_code: error instanceof JdFitError ? error.code : errorSummary(error).code,
      search_calls: recorder.calls.length,
      model_calls: counter.count,
    };
  }
}

/** Runs one fixture through `evaluateJobDescription` with injected, recorded dependencies. Never writes anything. */
export async function observeFixture(corpus: FixtureCorpus, dependencies: FixtureRunDependencies): Promise<FixtureObservation> {
  const probe = await probeSourceSelection(corpus, dependencies);
  const recorder = recordingSearch(dependencies.search);
  try {
    const response = await evaluateJobDescription(
      { jdText: corpus.fixture.jd_text },
      { client: dependencies.client, search: recorder.search, labelLookup: dependencies.labelLookup, now: dependencies.now, model: dependencies.model },
    );
    return {
      fixture_id: corpus.fixture.fixture_id,
      probe,
      response,
      raw_response: JSON.parse(JSON.stringify(response)),
      error: null,
      search_calls: recorder.calls,
    };
  } catch (error) {
    return { fixture_id: corpus.fixture.fixture_id, probe, response: null, raw_response: null, error: errorSummary(error), search_calls: recorder.calls };
  }
}

/** Runs every fixture in stable (fixture ID) order and returns the report object. */
export async function runRagEval(input: RunRagEvalInput): Promise<RagEvalReport> {
  const startedAt = input.clock();
  const corpora = [...input.index.fixtures].sort((left, right) => left.fixture.fixture_id.localeCompare(right.fixture.fixture_id));
  const results: FixtureRunResult[] = [];
  const recorder = new ModelCallRecorder();
  const rawFixtures: RawFixtureRecord[] = [];
  for (const corpus of corpora) {
    const supplied = input.dependenciesFor(corpus);
    const modelCalls: RawModelCall[] = [];
    const dependencies = supplied.client
      ? { ...supplied, client: transcribingModelClient(recordingModelClient(supplied.client, recorder), modelCalls) }
      : supplied;
    if (input.mode === "offline" && (!dependencies.client || !dependencies.search || !dependencies.labelLookup)) {
      throw new RagEvalConfigurationError(
        `${corpus.fixture.fixture_id}: deterministic evaluation requires an injected model client, search and label lookup; it never falls back to live services.`,
      );
    }
    const observation =
      input.mode === "live"
        ? (await withTransientRetry(() => observeFixture(corpus, dependencies), input.retry ?? DEFAULT_RETRY_POLICY, (value) => value.error?.message ?? null)).value
        : await observeFixture(corpus, dependencies);
    rawFixtures.push({ fixture_id: corpus.fixture.fixture_id, observation: JSON.parse(JSON.stringify(observation)), model_calls: modelCalls });
    results.push({ corpus, observation, score: scoreFixture(corpus, input.index, observation, input.mode) });
  }
  input.onRaw?.({ mode: input.mode, corpus: corpusInputsFromIndex(input.index), fixtures: rawFixtures });
  return buildRagEvalReport({
    mode: input.mode,
    runId: input.runId,
    startedAt,
    finishedAt: input.clock(),
    index: input.index,
    results,
    provenance: { git: input.git ?? readGitProvenance(), decision_run: input.decisionRun ?? false, models: recorder.snapshot() },
  });
}

/** Deterministic run over synthesized exports with scripted model and search. No network, keys, Supabase, or Storage. */
export async function runOfflineRagEval(fixtures: RagEvalFixture[], options: { runId?: string; git?: GitProvenance; onRaw?: (raw: RawRun) => void } = {}) {
  const index = buildOfflineCorpusIndex(fixtures);
  return runRagEval({
    mode: "offline",
    index,
    git: options.git,
    onRaw: options.onRaw,
    clock: () => OFFLINE_CLOCK_MS,
    runId: options.runId ?? offlineRunId(index),
    dependenciesFor: (corpus) =>
      createOfflineDependencies(corpus, index.revisions.get(identityKey(corpus.active))!.export, retainedExports(index)),
  });
}

/** Every retained revision export in the index, for the offline citation label lookup. */
export function retainedExports(index: CorpusIndex) {
  return [...index.revisions.values()].map((revision) => revision.export);
}

/** Offline run ID derives from the runner version and full fixture content, so identical inputs give identical IDs. */
function offlineRunId(index: CorpusIndex) {
  const seed = canonicalStringify({ runner: RAG_EVAL_RUNNER_VERSION, fixtures: [...index.fixtures].sort((left, right) => left.fixture.fixture_id.localeCompare(right.fixture.fixture_id)).map((corpus) => corpus.fixture) });
  return `offline-${createHash("sha256").update(seed).digest("hex").slice(0, 16)}`;
}
