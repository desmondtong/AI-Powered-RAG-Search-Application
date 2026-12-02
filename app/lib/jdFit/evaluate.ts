import {
  JD_FIT_CONTEXT_CHARACTERS,
  JD_FIT_DEADLINE_MS,
  JD_FIT_EXPERIENCES_PER_REQUIREMENT,
  JD_FIT_MATCHES_PER_REQUIREMENT,
  JD_FIT_RETRIEVAL_VERSION,
  JD_FIT_SEARCH_DEPTH,
  JD_FIT_MATCH_THRESHOLD,
  JD_FIT_MAX_OUTPUT_TOKENS,
  JD_FIT_MAX_REQUIREMENTS,
  JD_FIT_MODEL,
  JD_FIT_REPORT_PROMPT_VERSION,
  JD_FIT_REQUIREMENT_PROMPT_VERSION,
  JD_FIT_RETRIEVAL_CONCURRENCY,
  JD_FIT_VALIDATION_VERSION,
} from "./config";
import type { ApprovedExperienceSearchResult } from "../experience/approvedSearch";
import { buildExperienceContext, selectExperiences, type SelectedExperience } from "./context";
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
import { generateFitReport } from "./report";
import { extractJdRequirements, normalizeJdText } from "./requirements";
import {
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

export interface EvaluateJobDescriptionDependencies {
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
  /** Receives what the pipeline sends to the fit judge. Used by the evaluation harness; never part of the response. */
  observe?: (observation: JdFitPipelineObservation) => void;
}

/** What retrieval selected and what each classification request contained, for evaluation only. */
export interface JdFitPipelineObservation {
  requirements: JdFitRequirement[];
  /** Experience keys (`source|revision|logical experience`) selected for each requirement, best first. */
  selected_experiences: Record<string, string[]>;
  /** One entry per classification request: the requirements it judged and the passages it was given. */
  contexts: Array<{ requirement_ids: string[]; evidence: ApprovedExperienceSearchResult[] }>;
}

/**
 * Read-only JD-fit pipeline: validate request, extract requirements, retrieve active approved evidence per
 * requirement, budget context, generate a categorical report, and validate its citations.
 */
export async function evaluateJobDescription(
  body: unknown,
  dependencies: EvaluateJobDescriptionDependencies = {},
): Promise<JdFitResponse> {
  const { jdText: rawJdText } = parseJdFitRequest(body);
  const jdText = normalizeJdText(rawJdText, dependencies.maxJdCharacters);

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

  const retrieved = await retrieveRequirementEvidence({ requirements, deadline, search: dependencies.search });
  const experienceLimit = dependencies.experiencesPerRequirement ?? JD_FIT_EXPERIENCES_PER_REQUIREMENT;
  const selected = new Map<string, SelectedExperience[]>(retrieved.map((entry) => [entry.requirement_id, selectExperiences(entry.hits, experienceLimit)]));
  const facts: JdFitFact[] = needsFacts(requirements)
    ? computeFacts(requirements, await readFactRecords(deadline, dependencies.readActiveContent), (dependencies.now ?? Date.now)())
    : [];
  // One passage read covers the selected experiences and every experience a fact draws on.
  const toRead = new Map(selected);
  for (const fact of facts) {
    toRead.set(
      `fact:${fact.requirement_id}`,
      fact.experiences.map((experience) => ({ ...experience, best_rank: 0, hits: [] })),
    );
  }
  const passagesByExperience = await expandSelectedExperiences(toRead, deadline, dependencies.readPassages);
  const context = buildExperienceContext({
    requirements,
    selected,
    passagesByExperience,
    characterBudget: dependencies.contextCharacters ?? JD_FIT_CONTEXT_CHARACTERS,
    facts,
  });
  dependencies.observe?.({
    requirements,
    selected_experiences: Object.fromEntries([...selected].map(([requirementId, experiences]) => [requirementId, experiences.map((experience) => experience.key)])),
    contexts: [{ requirement_ids: requirements.map((requirement) => requirement.requirement_id), evidence: context.evidence.map((record) => record.hit) }],
  });

  let assessments: JdFitAssessment[];
  let reportGenerated = false;
  let reportRepairAttempted = false;
  let downgradedClaimCount = 0;
  let removedCitationCount = 0;
  const noEvidence = context.evidence.length === 0;

  if (noEvidence) {
    assessments = noEvidenceAssessments(requirements);
  } else {
    await resolveCitationLabels({ evidence: context.evidence, deadline, lookup: dependencies.labelLookup });
    const report = await generateFitReport({ requirements, context, client, deadline, model, maxOutputTokens });
    assessments = report.assessments;
    reportGenerated = true;
    reportRepairAttempted = report.repairAttempted;
    downgradedClaimCount = report.downgradedClaimCount;
    removedCitationCount = report.removedCitationCount;
  }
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
        ...context.stats,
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
    },
  });
}
