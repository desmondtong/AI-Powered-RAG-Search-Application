import {
  JD_FIT_BATCH_CONCURRENCY,
  JD_FIT_CONTEXT_CHARACTERS,
  JD_FIT_FACTS_VERSION,
  JD_FIT_REQUIREMENTS_PER_BATCH,
  JD_FIT_DEADLINE_MS,
  JD_FIT_EXPERIENCES_PER_REQUIREMENT,
  JD_FIT_INVESTIGATION_TURNS,
  JD_FIT_INVESTIGATOR_ENABLED,
  JD_FIT_MATCHES_PER_REQUIREMENT,
  JD_FIT_RETRIEVAL_VERSION,
  JD_FIT_SEARCH_DEPTH,
  JD_FIT_MATCH_THRESHOLD,
  JD_FIT_MAX_INVESTIGATIONS,
  JD_FIT_MAX_OUTPUT_TOKENS,
  JD_FIT_MAX_REQUIREMENTS,
  JD_FIT_MODEL,
  JD_FIT_REPORT_PROMPT_VERSION,
  JD_FIT_REQUIREMENT_PROMPT_VERSION,
  JD_FIT_RETRIEVAL_CONCURRENCY,
  JD_FIT_VALIDATION_VERSION,
} from "./config";
import type { ApprovedExperienceSearchResult } from "../experience/approvedSearch";
import { buildExperienceContext, selectExperiences, type EvidenceContext, type SelectedExperience } from "./context";
import { computeFacts, needsFacts, type JdFitFact } from "./facts";
import {
  JD_FIT_GAP_LABELS,
  JdFitResponseSchema,
  parseJdFitRequest,
  type JdFitAssessment,
  type JdFitRequirement,
  type JdFitResponse,
} from "./contracts";
import { JdFitDeadline, getJdFitModelClient, type JdFitModelClient } from "./generation";
import { investigateAssessments, noInvestigation, type InvestigateResult, type InvestigationHistory } from "./investigation";
import { createInvestigatorModel, type InvestigatorModel } from "./investigation/model";
import { generateFitReport } from "./report";
import { extractJdRequirements, normalizeJdText } from "./requirements";
import {
  approvedActiveContentRead,
  approvedEvidenceSearch,
  approvedExperiencePassageRead,
  approvedRevisionLabelLookup,
  expandSelectedExperiences,
  readFactRecords,
  resolveCitationLabels,
  retrieveRequirementEvidence,
  type JdFitActiveContentRead,
  type JdFitLabelLookup,
  type JdFitPassageRead,
  type JdFitSearch,
} from "./retrieval";
import { noEvidenceAssessments } from "./validation";
import type { WorkspaceContext } from "../workspace";

/** Requirements in JD order, split into consecutive batches of at most `size`. */
export function requirementBatches<T>(requirements: readonly T[], size: number): T[][] {
  const batches: T[][] = [];
  for (let index = 0; index < requirements.length; index += Math.max(1, size)) batches.push(requirements.slice(index, index + Math.max(1, size)));
  return batches;
}

/**
 * Runs tasks at most `limit` at a time and returns results in task order. If any task fails, the first failure in
 * task order is thrown once every started task has settled, so no partial result escapes.
 */
async function runInOrder<T>(tasks: Array<() => Promise<T>>, limit: number): Promise<T[]> {
  const settled: Array<PromiseSettledResult<T>> = new Array(tasks.length);
  let next = 0;
  const worker = async () => {
    while (next < tasks.length) {
      const index = next;
      next += 1;
      try {
        settled[index] = { status: "fulfilled", value: await tasks[index]() };
      } catch (reason) {
        settled[index] = { status: "rejected", reason };
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(Math.max(1, limit), tasks.length) }, worker));
  const failed = settled.find((result) => result.status === "rejected");
  if (failed) throw (failed as PromiseRejectedResult).reason;
  return settled.map((result) => (result as PromiseFulfilledResult<T>).value);
}

export interface EvaluateJobDescriptionDependencies {
  /**
   * The workspace evidence is read from, or a function that resolves it on first read. Required unless every read
   * below is injected; the route resolves it from the request, never from the body.
   */
  workspace?: WorkspaceContext | (() => WorkspaceContext);
  client?: JdFitModelClient;
  search?: JdFitSearch;
  labelLookup?: JdFitLabelLookup;
  readPassages?: JdFitPassageRead;
  /** Active approved content for computed facts; read only when a years or education requirement needs it. */
  readActiveContent?: JdFitActiveContentRead;
  now?: () => number;
  deadlineMs?: number;
  model?: string;
  maxOutputTokens?: number;
  maxRequirements?: number;
  maxJdCharacters?: number;
  contextCharacters?: number;
  /** Experiences kept per requirement; the evaluation ceiling lifts it so every experience is sent. */
  experiencesPerRequirement?: number;
  /** Requirements per classification request (design D5). */
  requirementsPerBatch?: number;
  /** Whether doubtful requirements get a second look; defaults to `JD_FIT_INVESTIGATOR`. */
  investigate?: boolean;
  /**
   * The investigator's model. When only `client` is injected there is no matching investigator, so nothing is
   * investigated: a caller that replaced the model never reaches the real provider.
   */
  investigatorModel?: InvestigatorModel;
  maxInvestigations?: number;
  investigationTurns?: number;
  /** Runs after the request is validated and before the first model call; the demo meters the fit check here. */
  beforeModelCalls?: () => Promise<void>;
  /** Receives what the pipeline sends to the fit judge. Used by the evaluation harness; never part of the response. */
  observe?: (observation: JdFitPipelineObservation) => void;
  /** Receives each investigation's full message history. Used by the evaluation harness; never part of the response. */
  observeInvestigation?: (history: InvestigationHistory) => void;
}

/** The investigator's model, or null when investigation is off or no model matches the injected client. */
function investigatorFor(dependencies: EvaluateJobDescriptionDependencies, model: string) {
  if (!(dependencies.investigate ?? JD_FIT_INVESTIGATOR_ENABLED)) return null;
  if (dependencies.investigatorModel) return dependencies.investigatorModel;
  return dependencies.client ? null : createInvestigatorModel(model);
}

/** What retrieval selected and what each classification request contained, for evaluation only. */
export interface JdFitPipelineObservation {
  requirements: JdFitRequirement[];
  /** Experience keys (`source|revision|logical experience`) selected for each requirement, best first. */
  selected_experiences: Record<string, string[]>;
  /** One entry per classification request: the requirements it judged and the passages it was given. */
  contexts: Array<{ requirement_ids: string[]; evidence: ApprovedExperienceSearchResult[] }>;
}

/** The evidence reads, each injected or bound on first use to the request's workspace. */
function workspaceReads(dependencies: EvaluateJobDescriptionDependencies) {
  let resolved: WorkspaceContext | null = null;
  const workspace = () => {
    const given = dependencies.workspace;
    if (!given) throw new Error("JD-fit evidence reads need a workspace.");
    resolved ??= typeof given === "function" ? given() : given;
    return resolved;
  };
  const need = <A extends unknown[], R>(injected: ((...args: A) => R) | undefined, bind: (workspace: WorkspaceContext) => (...args: A) => R) =>
    injected ?? ((...args: A) => bind(workspace())(...args));
  return {
    search: need(dependencies.search, approvedEvidenceSearch),
    readPassages: need(dependencies.readPassages, approvedExperiencePassageRead),
    readActiveContent: need(dependencies.readActiveContent, approvedActiveContentRead),
    labelLookup: need(dependencies.labelLookup, approvedRevisionLabelLookup),
  };
}

/**
 * Read-only JD-fit pipeline: validate request, extract requirements, retrieve active approved evidence per
 * requirement, budget context, generate a categorical report, validate its citations, and, when enabled, have an agent
 * double-check the doubtful requirements.
 */
export async function evaluateJobDescription(
  body: unknown,
  dependencies: EvaluateJobDescriptionDependencies = {},
): Promise<JdFitResponse> {
  const { jdText: rawJdText } = parseJdFitRequest(body);
  const jdText = normalizeJdText(rawJdText, dependencies.maxJdCharacters);
  const reads = workspaceReads(dependencies);
  await dependencies.beforeModelCalls?.();

  const deadlineMs = dependencies.deadlineMs ?? JD_FIT_DEADLINE_MS;
  const deadline = new JdFitDeadline(deadlineMs, dependencies.now);
  const model = dependencies.model ?? JD_FIT_MODEL;
  const maxOutputTokens = dependencies.maxOutputTokens ?? JD_FIT_MAX_OUTPUT_TOKENS;
  const client = dependencies.client ?? getJdFitModelClient();

  const extracted = await extractJdRequirements({
    jdText,
    client,
    deadline,
    model,
    maxOutputTokens,
    maxRequirements: dependencies.maxRequirements ?? JD_FIT_MAX_REQUIREMENTS,
  });
  const requirements = extracted.requirements;

  const retrieved = await retrieveRequirementEvidence({ requirements, deadline, search: reads.search });
  const experienceLimit = dependencies.experiencesPerRequirement ?? JD_FIT_EXPERIENCES_PER_REQUIREMENT;
  const selected = new Map<string, SelectedExperience[]>(retrieved.map((entry) => [entry.requirement_id, selectExperiences(entry.hits, experienceLimit)]));
  const facts: JdFitFact[] = needsFacts(requirements)
    ? computeFacts(requirements, await readFactRecords(deadline, reads.readActiveContent), (dependencies.now ?? Date.now)())
    : [];
  // One passage read covers the selected experiences and every experience a fact draws on.
  const toRead = new Map(selected);
  for (const fact of facts) {
    toRead.set(
      `fact:${fact.requirement_id}`,
      fact.experiences.map((experience) => ({ ...experience, best_rank: 0, hits: [] })),
    );
  }
  const passagesByExperience = await expandSelectedExperiences(toRead, deadline, reads.readPassages);

  // Batches in JD order (design D5). Each gets its own context and budget; the handle registry is shared, so a passage
  // sent to two batches keeps one handle.
  const characterBudget = dependencies.contextCharacters ?? JD_FIT_CONTEXT_CHARACTERS;
  const handleRegistry = new Map<string, string>();
  const batches = requirementBatches(requirements, dependencies.requirementsPerBatch ?? JD_FIT_REQUIREMENTS_PER_BATCH).map((batch) => ({
    requirements: batch,
    context: buildExperienceContext({ requirements: batch, selected, passagesByExperience, characterBudget, facts, handleRegistry }),
  }));
  dependencies.observe?.({
    requirements,
    selected_experiences: Object.fromEntries([...selected].map(([requirementId, experiences]) => [requirementId, experiences.map((experience) => experience.key)])),
    contexts: batches.map(({ requirements: batch, context }) => ({
      requirement_ids: batch.map((requirement) => requirement.requirement_id),
      evidence: context.evidence.map((record) => record.hit),
    })),
  });

  let assessments: JdFitAssessment[];
  let reportGenerated = false;
  let reportRepairAttempted = false;
  let downgradedClaimCount = 0;
  let removedCitationCount = 0;
  const noEvidence = batches.every(({ context }) => context.evidence.length === 0);

  if (noEvidence) {
    assessments = noEvidenceAssessments(requirements);
  } else {
    await resolveCitationLabels({ evidence: batches.flatMap(({ context }) => context.evidence), deadline, lookup: reads.labelLookup });
    // A batch with no evidence needs no model call. Any failed batch fails the evaluation with its own error.
    const reports = await runInOrder(
      batches.map(({ requirements: batch, context }) => async () =>
        context.evidence.length === 0
          ? { assessments: noEvidenceAssessments(batch), repairAttempted: false, downgradedClaimCount: 0, removedCitationCount: 0, generated: false }
          : { ...(await generateFitReport({ requirements: batch, context, client, deadline, model, maxOutputTokens })), generated: true },
      ),
      JD_FIT_BATCH_CONCURRENCY,
    );
    assessments = reports.flatMap((report) => report.assessments);
    reportGenerated = reports.some((report) => report.generated);
    reportRepairAttempted = reports.some((report) => report.repairAttempted);
    downgradedClaimCount = reports.reduce((sum, report) => sum + report.downgradedClaimCount, 0);
    removedCitationCount = reports.reduce((sum, report) => sum + report.removedCitationCount, 0);
  }
  const contexts = batches.map(({ context }) => context);
  const investigator = noEvidence ? null : investigatorFor(dependencies, model);
  const investigated: InvestigateResult = investigator
    ? await investigateAssessments({
        requirements,
        assessments,
        contexts,
        handleRegistry,
        reads,
        model: investigator,
        deadline,
        now: dependencies.now,
        maxInvestigations: dependencies.maxInvestigations ?? JD_FIT_MAX_INVESTIGATIONS,
        maxTurns: dependencies.investigationTurns ?? JD_FIT_INVESTIGATION_TURNS,
        observe: dependencies.observeInvestigation,
      })
    : noInvestigation(assessments, false);
  assessments = investigated.assessments;
  deadline.requireRemaining("response");

  const requirementById = new Map(requirements.map((requirement) => [requirement.requirement_id, requirement]));
  const gaps = assessments
    .filter((assessment) => JD_FIT_GAP_LABELS.has(assessment.fit))
    .map((assessment) => {
      const requirement = requirementById.get(assessment.requirement_id)!;
      return {
        requirement_id: requirement.requirement_id,
        text: requirement.text,
        importance: requirement.importance,
        fit: assessment.fit as "weak" | "missing",
      };
    });

  return JdFitResponseSchema.parse({
    status: noEvidence ? "no_evidence" : "evaluated",
    requirements,
    assessments,
    gaps,
    investigations: investigated.investigations,
    diagnostics: {
      model,
      requirement_prompt_version: JD_FIT_REQUIREMENT_PROMPT_VERSION,
      report_prompt_version: JD_FIT_REPORT_PROMPT_VERSION,
      validation_version: JD_FIT_VALIDATION_VERSION,
      deadline_ms: deadlineMs,
      max_output_tokens: maxOutputTokens,
      requirement_count: requirements.length,
      retrieval: {
        version: JD_FIT_RETRIEVAL_VERSION,
        search_depth: JD_FIT_SEARCH_DEPTH,
        key_term_count: requirements.reduce((sum, requirement) => sum + requirement.key_terms.length, 0),
        match_count: JD_FIT_MATCHES_PER_REQUIREMENT,
        match_threshold: JD_FIT_MATCH_THRESHOLD,
        concurrency: JD_FIT_RETRIEVAL_CONCURRENCY,
        ...combinedContextStats(contexts, characterBudget),
        facts_version: JD_FIT_FACTS_VERSION,
        fact_count: facts.length,
        batch_count: batches.length,
        experiences_selected: new Set([...selected.values()].flat().map((experience) => experience.key)).size,
        whole_experiences: sumStat(contexts, "whole_experiences"),
        partial_experiences: sumStat(contexts, "partial_experiences"),
        passages_expanded: sumStat(contexts, "passages_expanded"),
        stale_experience_count: sumStat(contexts, "stale_experience_count"),
        batch_context_characters: contexts.map((context) => context.stats.context_characters),
      },
      generation: {
        requirement_repair_attempted: extracted.repairAttempted,
        report_generated: reportGenerated,
        report_repair_attempted: reportRepairAttempted,
      },
      validation: {
        downgraded_claim_count: downgradedClaimCount,
        removed_citation_count: removedCitationCount,
      },
      investigation: investigated.diagnostics,
    },
  });
}

function sumStat(contexts: EvidenceContext[], name: "whole_experiences" | "partial_experiences" | "passages_expanded" | "stale_experience_count") {
  return contexts.reduce((sum, context) => sum + (context.experienceStats?.[name] ?? 0), 0);
}

/** Context counts across batches: per-requirement counts summed, distinct passages counted once by handle. */
function combinedContextStats(contexts: EvidenceContext[], characterBudget: number) {
  return {
    retrieved_count: contexts.reduce((sum, context) => sum + context.stats.retrieved_count, 0),
    deduped_evidence_count: contexts.reduce((sum, context) => sum + context.stats.deduped_evidence_count, 0),
    context_evidence_count: new Set(contexts.flatMap((context) => context.evidence.map((record) => record.handle))).size,
    trimmed_evidence_count: contexts.reduce((sum, context) => sum + context.stats.trimmed_evidence_count, 0),
    context_characters: contexts.reduce((sum, context) => sum + context.stats.context_characters, 0),
    context_character_budget: characterBudget,
    context_truncated: contexts.some((context) => context.stats.context_truncated),
  };
}
