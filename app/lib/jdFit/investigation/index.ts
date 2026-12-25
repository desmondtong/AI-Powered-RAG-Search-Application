import { mapChatMessagesToStoredMessages, type StoredMessage } from "@langchain/core/messages";
import {
  JD_FIT_INVESTIGATION_CONCURRENCY,
  JD_FIT_INVESTIGATION_MIN_MS,
  JD_FIT_INVESTIGATION_PROMPT_VERSION,
  JD_FIT_INVESTIGATION_REJECTIONS,
  JD_FIT_INVESTIGATION_RESERVE_MS,
  JD_FIT_INVESTIGATION_RESULT_CHARACTERS,
} from "../config";
import type { JdFitAssessment, JdFitInvestigation, JdFitInvestigationDiagnostics, JdFitRequirement } from "../contracts";
import type { EvidenceContext, EvidenceRecord } from "../context";
import { JdFitDeadline } from "../generation";
import { belowMinimumRequirements } from "../report";
import { mapWithConcurrency } from "../retrieval";
import { applySafeDowngrades } from "../validation";
import { InvestigationEvidence, showPassages, type InvestigationReads } from "./evidence";
import { buildInvestigationGraph } from "./graph";
import { disableTracing } from "../../agentModel";
import type { InvestigatorModel } from "./model";
import { openingMessages } from "./prompt";
import { selectForInvestigation, type InvestigationCandidate } from "./select";

/** The full message history of one investigation, for the evaluation harness only; never part of the response. */
export interface InvestigationHistory {
  requirement_id: string;
  outcome: JdFitInvestigation["outcome"];
  messages: StoredMessage[];
}

export interface InvestigateInput {
  requirements: JdFitRequirement[];
  assessments: JdFitAssessment[];
  contexts: EvidenceContext[];
  handleRegistry: Map<string, string>;
  reads: InvestigationReads;
  model: InvestigatorModel;
  deadline: JdFitDeadline;
  now?: () => number;
  maxInvestigations: number;
  maxTurns: number;
  /** Overrides the time limit of one model call, for tests. */
  callMs?: number;
  observe?: (history: InvestigationHistory) => void;
}

export interface InvestigateResult {
  assessments: JdFitAssessment[];
  investigations: JdFitInvestigation[];
  diagnostics: JdFitInvestigationDiagnostics;
}

export function noInvestigation(assessments: JdFitAssessment[], enabled: boolean): InvestigateResult {
  return {
    assessments,
    investigations: [],
    diagnostics: {
      enabled,
      prompt_version: JD_FIT_INVESTIGATION_PROMPT_VERSION,
      investigated_count: 0,
      over_cap_count: 0,
      out_of_time_count: 0,
      accepted_count: 0,
      changed_count: 0,
      turn_count: 0,
      rejected_submission_count: 0,
    },
  };
}

interface Finished {
  investigation: JdFitInvestigation;
  assessment: JdFitAssessment;
  turns: number;
  rejections: number;
}

async function investigateOne(candidate: InvestigationCandidate, input: InvestigateInput, evidence: InvestigationEvidence): Promise<Finished> {
  const { requirement, assessment, trigger } = candidate;
  const id = requirement.requirement_id;
  const entry = { requirement_id: id, trigger, first_fit: assessment.fit };
  const now = input.now ?? Date.now;
  const budgetMs = input.deadline.remainingMs() - JD_FIT_INVESTIGATION_RESERVE_MS;
  const deadline = new JdFitDeadline(budgetMs, input.now);
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), budgetMs);
  try {
    const context = input.contexts.find((candidateContext) => candidateContext.handlesByRequirement.has(id));
    const handles = new Set([...assessment.citations.map((citation) => citation.evidence_handle), ...(context?.handlesByRequirement.get(id) ?? [])]);
    const records = [...handles].map((handle) => evidence.record(handle)).filter((record): record is EvidenceRecord => Boolean(record));
    const shown = showPassages(evidence, records, JD_FIT_INVESTIGATION_RESULT_CHARACTERS);
    const facts = (context?.facts ?? []).filter(({ fact }) => fact.requirement_id === id);
    const belowMinimum = context ? belowMinimumRequirements(context) : new Set<string>();

    const graph = buildInvestigationGraph({
      requirement,
      belowMinimum: belowMinimum.has(id),
      evidence,
      model: input.model,
      deadline,
      signal: abort.signal,
      maxTurns: input.maxTurns,
      now: now(),
      callMs: input.callMs,
    });
    const final = await graph.invoke(
      { messages: openingMessages(candidate, shown, facts), shownHandles: shown.handles, shownLabels: shown.labels },
      { recursionLimit: (input.maxTurns + JD_FIT_INVESTIGATION_REJECTIONS) * 2 + 5 },
    );
    const outcome = final.outcome ?? "failed";
    input.observe?.({ requirement_id: id, outcome, messages: mapChatMessagesToStoredMessages(final.messages) });

    let result = assessment;
    if (outcome === "accepted" && final.submission) {
      const seen = [...new Set(final.shownHandles)].map((handle) => evidence.record(handle)).filter((record): record is EvidenceRecord => Boolean(record));
      [result] = applySafeDowngrades({ assessments: [{ requirement_id: id, ...final.submission }] }, [requirement], seen, { belowMinimum }).assessments;
    }
    return { investigation: { ...entry, final_fit: result.fit, outcome, steps: final.steps }, assessment: result, turns: final.turns, rejections: final.rejections };
  } catch {
    // Nothing in an investigation may cost the user their report (design D7).
    return { investigation: { ...entry, final_fit: assessment.fit, outcome: "failed", steps: [] }, assessment, turns: 0, rejections: 0 };
  } finally {
    clearTimeout(timer);
    // The deadline can end the graph just before the timer fires; without this the hung request would keep running.
    abort.abort();
  }
}

/**
 * Second pass over the doubtful requirements (design D1). Each runs its own graph; a failed, exhausted or timed-out one
 * keeps its validated first-pass assessment, so this never throws.
 */
export async function investigateAssessments(input: InvestigateInput): Promise<InvestigateResult> {
  disableTracing();
  const { selected, overCap } = selectForInvestigation(input.requirements, input.assessments, input.maxInvestigations);
  const evidence = new InvestigationEvidence(input.reads, input.handleRegistry, input.contexts);
  const results = await mapWithConcurrency(selected, JD_FIT_INVESTIGATION_CONCURRENCY, async (candidate) =>
    input.deadline.remainingMs() < JD_FIT_INVESTIGATION_MIN_MS ? null : investigateOne(candidate, input, evidence),
  );
  const finished = results.filter((result): result is Finished => result !== null);
  const replaced = new Map(finished.map((result) => [result.assessment.requirement_id, result.assessment]));
  const base = noInvestigation([], true).diagnostics;
  return {
    assessments: input.assessments.map((assessment) => replaced.get(assessment.requirement_id) ?? assessment),
    investigations: finished.map((result) => result.investigation),
    diagnostics: {
      ...base,
      investigated_count: finished.length,
      over_cap_count: overCap,
      out_of_time_count: results.length - finished.length,
      accepted_count: finished.filter(({ investigation }) => investigation.outcome === "accepted").length,
      changed_count: finished.filter(({ investigation }) => investigation.first_fit !== investigation.final_fit).length,
      turn_count: finished.reduce((sum, result) => sum + result.turns, 0),
      rejected_submission_count: finished.reduce((sum, result) => sum + result.rejections, 0),
    },
  };
}
