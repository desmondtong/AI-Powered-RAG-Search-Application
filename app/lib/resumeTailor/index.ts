/** Drafts resume bullets from the evidence behind a fit report (design D11). Free of HTTP; the caller supplies workspace and quota. */
import { disableTracing } from "../agentModel";
import { JdFitDeadline, getJdFitModelClient, type JdFitModelClient } from "../jdFit/generation";
import { RunBudget } from "./budget";
import { checkBullet } from "./checks";
import { RESUME_TAILOR_CHECKS_VERSION, RESUME_TAILOR_CONCURRENCY, RESUME_TAILOR_WRITER_PROMPT_VERSION, resumeTailorSettings, type ResumeTailorSettings } from "./config";
import { separateCritic, type Reviewer } from "./critic";
import { ResumeTailorError, TailorResponseSchema, type LeftOutBullet, type ReadyBullet, type TailorRequest, type TailorResponse } from "./contracts";
import { loadTailorEvidence, type TailorEvidence, type TailorReads } from "./evidence";
import { buildTailorGraph, type TailorEvent, type TailorProgress } from "./graph";
import type { BulletRecord } from "./state";
import { approvedExperiencePassageRead, approvedRevisionLabelLookup } from "../jdFit/retrieval";
import type { WorkspaceContext } from "../workspace";

export interface TailorOptions {
  reads: TailorReads;
  client?: JdFitModelClient;
  /** The separate critic unless given. Null switches the review off, for evaluation only. */
  reviewer?: Reviewer | null;
  settings?: ResumeTailorSettings;
  /** Runs once, after the evidence is loaded and before the first model call: the place for a quota. */
  beforeModelCalls?: () => Promise<void>;
  /** Can only shorten the run. */
  deadline?: JdFitDeadline;
  signal?: AbortSignal;
  onProgress?: (progress: TailorProgress) => void;
  onEvent?: (event: TailorEvent) => void;
  maxCalls?: number;
  callMs?: number;
  clock?: () => number;
}

export async function runTailoring(request: TailorRequest, options: TailorOptions): Promise<TailorResponse> {
  disableTracing();
  const clock = options.clock ?? Date.now;
  const started = clock();
  const settings = options.settings ?? resumeTailorSettings();
  const reviewer = options.reviewer === undefined ? separateCritic(settings.criticModel) : options.reviewer;
  const deadline = new JdFitDeadline(Math.max(1, Math.min(settings.deadlineMs, options.deadline?.remainingMs() ?? Infinity)), clock);
  const evidence = await loadTailorEvidence(request, options.reads, deadline);
  const stopIfCancelled = () => {
    if (options.signal?.aborted) throw new ResumeTailorError("tailoring-cancelled", "Drafting was cancelled.", 499);
  };
  stopIfCancelled();

  // Ends calls that are still running once the run is over, whatever the reason.
  const over = new AbortController();
  const signal = AbortSignal.any([over.signal, ...(options.signal ? [options.signal] : [])]);
  const respond = (state: { bullets: BulletRecord[]; log: TailorResponse["rounds"]; partial: boolean; failedReviews: number }, budget: RunBudget | null): TailorResponse => {
    const { bullets, left_out } = divide(state.bullets, evidence, new Date(started));
    const covered = new Set(bullets.flatMap((bullet) => bullet.requirement_ids));
    return TailorResponseSchema.parse({
      status: evidence.requirements.length === 0 ? "nothing_to_tailor" : "tailored",
      completion: state.partial ? "partial" : "complete",
      bullets,
      left_out,
      uncovered_requirement_ids: request.requirements.map((requirement) => requirement.requirement_id).filter((id) => !covered.has(id)),
      stale_reference_count: evidence.stale_reference_count,
      rounds: state.log,
      diagnostics: {
        versions: { writer: RESUME_TAILOR_WRITER_PROMPT_VERSION, critic: reviewer?.version ?? null, checks: RESUME_TAILOR_CHECKS_VERSION },
        models: { writer: settings.writerModel, critic: reviewer?.model ?? null },
        counts: { model_calls: budget?.calls ?? 0, usable_requirements: evidence.requirements.length, passages: evidence.passages.length, failed_reviews: state.failedReviews },
        tokens: budget ? { ...budget.tokens } : { input: 0, output: 0 },
        duration_ms: Math.max(0, Math.round(clock() - started)),
      },
    } satisfies TailorResponse);
  };
  if (evidence.requirements.length === 0) return respond({ bullets: [], log: [], partial: false, failedReviews: 0 }, null);

  await options.beforeModelCalls?.();
  const budget = new RunBudget(options.client ?? getJdFitModelClient(), deadline, signal, options.maxCalls, options.callMs);
  try {
    const graph = buildTailorGraph({ evidence, budget, writerModel: settings.writerModel, reviewer, revisions: settings.revisions, now: new Date(started), onProgress: options.onProgress, onEvent: options.onEvent });
    const state = await graph.invoke({}, { recursionLimit: 60, maxConcurrency: RESUME_TAILOR_CONCURRENCY, signal });
    stopIfCancelled();
    if (state.end === "draft-failed") throw new ResumeTailorError("draft-failed", "No bullets could be drafted. Try again.", 502);
    if (state.end === "review-failed") throw new ResumeTailorError("review-failed", "The drafted bullets could not be reviewed. Try again.", 502);
    return respond({ bullets: state.bullets, log: state.log, partial: state.end === "out-of-budget", failedReviews: state.reviews.filter((review) => !review.verdict).length }, budget);
  } catch (error) {
    stopIfCancelled();
    if (error instanceof ResumeTailorError) throw error;
    throw new ResumeTailorError("tailoring-failed", "Drafting bullets failed. Try again.", 500);
  } finally {
    over.abort();
  }
}

/** Ready and left-out bullets. Everything that passed is checked once more as it will be returned. */
function divide(records: BulletRecord[], evidence: TailorEvidence, now: Date) {
  const bullets: ReadyBullet[] = [];
  const left_out: LeftOutBullet[] = [];
  for (const record of records) {
    const { bullet_id, text, requirement_ids } = record;
    const failed = record.status === "passed" ? checkBullet(record, evidence, { others: bullets.map((bullet) => bullet.text), now }) : [];
    if (record.status !== "passed" || failed.length > 0) {
      const objections = failed.length > 0 ? failed.map(({ words, message }) => ({ words, kind: "failed-check" as const, note: message })) : record.objections;
      left_out.push({ bullet_id, text: text.slice(0, 500), requirement_ids: requirement_ids.filter((id) => /^R[1-9]\d*$/.test(id)), reason: failed.length > 0 ? "failed-check" : (record.reason ?? "not-reviewed"), objections });
      continue;
    }
    const cited = record.handles.map((handle) => evidence.passages.find((passage) => passage.handle === handle)!);
    const attributions = [...new Set(cited.flatMap((passage) => (passage.attribution.length > 0 ? passage.attribution : ["unspecified"])))];
    const experience = evidence.experiences.find(({ id }) => id === cited[0].experience);
    bullets.push({
      bullet_id,
      text,
      requirement_ids,
      attribution: (attributions.length === 1 ? attributions[0] : "mixed") as ReadyBullet["attribution"],
      // Many jobs in a CV have a role and an employer but no title of their own.
      experience_title: (experience?.title ?? [experience?.role, experience?.organization].filter(Boolean).join(", ")) || null,
      citations: cited.map((passage) => passage.citation),
      rounds: record.rounds,
    });
  }
  return { bullets, left_out };
}

/**
 * What a route or another agent calls. The caller supplies the workspace and the quota. Bullets go to the user word
 * for word: text that somebody rewrote has not been checked.
 */
export function tailorResume(request: TailorRequest, { workspace, ...options }: Partial<TailorOptions> & { workspace: WorkspaceContext }): Promise<TailorResponse> {
  return runTailoring(request, { ...options, reads: options.reads ?? { readPassages: approvedExperiencePassageRead(workspace), labelLookup: approvedRevisionLabelLookup(workspace) } });
}

/** Counts and reasons for a supervising agent, without bullet text. */
export function summariseTailoring(response: TailorResponse) {
  const reasons: Partial<Record<LeftOutBullet["reason"], number>> = {};
  for (const { reason } of response.left_out) reasons[reason] = (reasons[reason] ?? 0) + 1;
  return {
    status: response.status,
    completion: response.completion,
    ready: response.bullets.length,
    left_out: reasons,
    uncovered_requirement_ids: response.uncovered_requirement_ids,
    stale_reference_count: response.stale_reference_count,
    rounds: response.rounds.length,
  };
}
