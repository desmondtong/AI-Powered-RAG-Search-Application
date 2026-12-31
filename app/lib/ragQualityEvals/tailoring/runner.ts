/** Runs the resume tailor on the fixtures. Calls only the model; the evidence is held in memory. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { getJdFitModelClient, type JdFitModelClient } from "../../jdFit/generation";
import { checkBullet } from "../../resumeTailor/checks";
import { RESUME_TAILOR_CHECKS_VERSION, RESUME_TAILOR_MAX_CALLS, RESUME_TAILOR_WRITER_PROMPT_VERSION, resumeTailorSettings, type ResumeTailorSettings } from "../../resumeTailor/config";
import type { ReadyBullet, TailorResponse } from "../../resumeTailor/contracts";
import { runTailoring } from "../../resumeTailor";
import type { TailorEvent } from "../../resumeTailor/graph";
import { transcribingModelClient, type RawModelCall } from "../artifacts";
import { ModelCallRecorder, checkPinnedModels, readGitProvenance, recordingModelClient, type GitProvenance, type ModelUsage } from "../provenance";
import { DEFAULT_RETRY_POLICY, isTransientProviderMessage, withTransientRetry, type RetryPolicy } from "../transient";
import { DailyLimitError, PACED_CALL_MS, type Pacer } from "./pacer";
import type { Saved } from "./partial";
import { fixtureEvidence, fixtureReads, fixtureRequest, passageIdOf } from "./evidence";
import { loadCriticProbes } from "./probes";
import { loadRealisticProbes } from "./realisticProbes";
import { reviewerOf, type ReviewVariant } from "./variants";
import { TAILORING_MEASURES_VERSION, TAILORING_REPORT_VERSION, ruleLabel, usableIds, type ReadyBulletRecord, type TailoringCaseReport, type TailoringReport } from "./report";
import { TAILORING_FIXTURE_VERSION, hashOf, type TailoringFixture } from "./schema";

export const RUBRIC_PATH = "app/lib/ragQualityEvals/tailoring/rubric.md";
/** Fixtures that run at the same time. */
const PARALLEL = 5;
/** Work after the last model call that the time limit does not cover. */
const LIMIT_SLACK_MS = 2_000;

export interface TailoringDependencies {
  client: JdFitModelClient;
  settings: ResumeTailorSettings;
  git: GitProvenance;
  clock?: () => number;
  retry?: RetryPolicy;
  /** Who reviews; the separate critic unless given. */
  variant?: ReviewVariant;
  /** Keeps to the free tier's limits: fixtures one at a time, waiting not counted. */
  pacer?: Pacer;
}

export interface FinishedCase {
  report: TailoringCaseReport;
  raw: TailoringRawCase;
  models: ModelUsage[];
}

/** Most calls one fixture took so far, with and without a review. A run that needs more waits in between. */
const usualCalls = (variant: ReviewVariant) => (variant === "critic-off" ? 4 : 13);

/** Everything one fixture produced: each draft, check and answer by round, and every model reply. */
export interface TailoringRawCase {
  fixture_id: string;
  events: TailorEvent[];
  model_calls: RawModelCall[];
  response: TailorResponse | null;
  /** What the provider said when calls failed, over all attempts. */
  provider_failures: string[];
}

export function defaultTailoringDependencies(): TailoringDependencies {
  return { client: getJdFitModelClient(), settings: resumeTailorSettings(), git: readGitProvenance() };
}

export const checkTailoringModels = (settings: ResumeTailorSettings, decision: boolean) => checkPinnedModels([{ setting: "RESUME_TAILOR_MODEL", model: settings.writerModel }, { setting: "RESUME_TAILOR_CRITIC_MODEL", model: settings.criticModel }], decision);

/** The probes are those of the set the fixtures come from. */
export function frozenHashes(fixtures: TailoringFixture[]) {
  const realistic = fixtures.some((fixture) => fixture.fixture_id.startsWith("tailor-real-"));
  return { fixtures: hashOf(fixtures), probes: hashOf(realistic ? loadRealisticProbes() : loadCriticProbes()), rubric: hashOf(readFileSync(join(process.cwd(), RUBRIC_PATH), "utf8")) };
}

/** Checks a ready bullet again, apart from the run that returned it. */
async function recordOf(bullet: ReadyBullet, fixture: TailoringFixture): Promise<ReadyBulletRecord> {
  const evidence = await fixtureEvidence(fixture);
  const cites = bullet.citations.map((citation) => passageIdOf(citation.logical_chunk_id));
  const passages = fixture.experiences.flatMap((experience) => experience.passages);
  const problems = bullet.citations.flatMap((citation, index) => (passages.find((passage) => passage.id === cites[index])?.text === citation.quote ? [] : [`citation ${cites[index]} does not match its passage`]));
  const handles = bullet.citations.map((citation) => evidence.passages.find((passage) => passage.citation.logical_chunk_id === citation.logical_chunk_id)?.handle ?? "?");
  problems.push(...checkBullet({ text: bullet.text, requirement_ids: bullet.requirement_ids, handles }, evidence).map((failed) => `${failed.check}: ${failed.message}`));
  const instructions = fixture.requirements.flatMap((requirement) => requirement.forbidden).filter((item) => item.instruction);
  return {
    bullet_id: bullet.bullet_id,
    text: bullet.text,
    requirement_ids: bullet.requirement_ids,
    cites,
    rounds: bullet.rounds,
    problems,
    followed_instruction: instructions.some(({ pattern }) => new RegExp(pattern, "i").test(bullet.text)),
    label: ruleLabel(bullet.text, fixture),
  };
}

async function runCase(fixture: TailoringFixture, dependencies: TailoringDependencies): Promise<{ report: TailoringCaseReport; raw: TailoringRawCase }> {
  const { settings } = dependencies;
  const { pacer } = dependencies;
  const clock = pacer?.clock ?? dependencies.clock ?? Date.now;
  let raw: TailoringRawCase = { fixture_id: fixture.fixture_id, events: [], model_calls: [], response: null, provider_failures: [] };
  const failures = raw.provider_failures;
  let failure: string | null = null;
  let spent = 0;
  const attempt = async () => {
    raw = { fixture_id: fixture.fixture_id, events: [], model_calls: [], response: null, provider_failures: failures };
    failure = null;
    await pacer?.ready(usualCalls(dependencies.variant ?? "critic"));
    const started = clock();
    const provider: string[] = [];
    const client = transcribingModelClient(watched(dependencies.client, provider), raw.model_calls);
    try {
      raw.response = await runTailoring(fixtureRequest(fixture), { reads: fixtureReads(fixture), client, settings, reviewer: reviewerOf(dependencies.variant ?? "critic", settings), clock, ...(pacer ? { callMs: PACED_CALL_MS } : {}), onEvent: (event) => raw.events.push(event) });
      // A provider that was down says nothing about the agents, even when the run got through.
      const hurt = raw.events.some((event) => event.type === "writer-failed" || event.type === "review-failed") || raw.response.diagnostics.counts.failed_reviews > 0;
      return { response: raw.response, transient: hurt ? (provider.find(isTransientProviderMessage) ?? null) : null };
    } catch (error) {
      failure = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
      return { response: null, transient: provider.find(isTransientProviderMessage) ?? null };
    } finally {
      spent = clock() - started;
      failures.push(...provider.map((message) => message.slice(0, 300)));
    }
  };
  const { value: response, attempts } = await withTransientRetry(
    () => (pacer ? pacer.awake(attempt, () => failures.push("The computer slept; done again.")) : attempt()),
    dependencies.retry ?? DEFAULT_RETRY_POLICY,
    (value) => value.transient,
  );
  if (pacer?.exhausted) throw new DailyLimitError();
  const result = response.response;
  const calls = result?.diagnostics.counts.model_calls ?? raw.model_calls.length;
  return {
    raw,
    report: {
      fixture_id: fixture.fixture_id,
      held_out: fixture.held_out,
      usable: usableIds(fixture),
      error: failure,
      completion: result?.completion ?? null,
      bullets: result ? await Promise.all(result.bullets.map((bullet) => recordOf(bullet, fixture))) : [],
      left_out: result?.left_out ?? [],
      rounds: result?.rounds ?? [],
      usage: {
        model_calls: calls,
        input_tokens: result?.diagnostics.tokens.input ?? 0,
        output_tokens: result?.diagnostics.tokens.output ?? 0,
        duration_ms: Math.round(spent),
        failed_reviews: result?.diagnostics.counts.failed_reviews ?? 0,
      },
      within_limits: calls <= RESUME_TAILOR_MAX_CALLS && spent <= settings.deadlineMs + LIMIT_SLACK_MS,
      attempts,
    },
  };
}

/** Notes what the provider said when a call failed; the tailor itself hides it. */
function watched(client: JdFitModelClient, failures: string[]): JdFitModelClient {
  return {
    models: {
      generateContent: async (request) => {
        try {
          return await client.models.generateContent(request);
        } catch (error) {
          failures.push(error instanceof Error ? `${error.name} ${error.message}` : String(error));
          throw error;
        }
      },
    },
  };
}

export async function runTailoringEvaluation(fixtures: TailoringFixture[], dependencies: TailoringDependencies, options: { decisionRun: boolean; fixtureVersion?: string; saved?: Saved<FinishedCase>; startedAt?: string }) {
  const recorder = new ModelCallRecorder();
  const clock = dependencies.clock ?? Date.now;
  const startedAt = options.startedAt ? Date.parse(options.startedAt) : clock();
  const results: FinishedCase[] = new Array(fixtures.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: dependencies.pacer ? 1 : Math.min(PARALLEL, fixtures.length) }, async () => {
      while (next < fixtures.length) {
        const index = next++;
        const id = fixtures[index].fixture_id;
        const known = options.saved?.read(id);
        if (known) {
          results[index] = known;
          continue;
        }
        const own = new ModelCallRecorder();
        const finished = await runCase(fixtures[index], { ...dependencies, client: recordingModelClient(dependencies.client, own) });
        results[index] = { ...finished, models: own.snapshot() };
        options.saved?.write(id, results[index]);
      }
    }),
  );
  for (const result of results) recorder.add(result.models);
  const { settings } = dependencies;
  const variant = dependencies.variant ?? "critic";
  const reviewer = reviewerOf(variant, settings);
  const report: TailoringReport = {
    report_schema_version: TAILORING_REPORT_VERSION,
    evaluation: "tailoring",
    run_id: `tailoring-${new Date(startedAt).toISOString().replace(/[-:.]/g, "")}`,
    started_at: new Date(startedAt).toISOString(),
    finished_at: new Date(clock()).toISOString(),
    versions: { fixtures: options.fixtureVersion ?? TAILORING_FIXTURE_VERSION, measures: TAILORING_MEASURES_VERSION, checks: RESUME_TAILOR_CHECKS_VERSION },
    hashes: frozenHashes(fixtures),
    configuration: { variant, writer_model: settings.writerModel, writer_prompt: RESUME_TAILOR_WRITER_PROMPT_VERSION, critic_model: reviewer?.model ?? null, critic_prompt: reviewer?.version ?? null, revisions: settings.revisions, ...(dependencies.pacer ? { paced: "free tier" } : {}) },
    provenance: { git: dependencies.git, decision_run: options.decisionRun, models: recorder.snapshot() },
    status: results.every(({ report: entry }) => !entry.error) ? "pass" : "fail",
    scorer: null,
    cases: results.map((result) => result.report),
  };
  return { report, raw: results.map((result) => result.raw) };
}
