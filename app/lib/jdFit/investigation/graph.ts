import { AIMessage, HumanMessage, ToolMessage, type BaseMessage } from "@langchain/core/messages";
import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import { JD_FIT_INVESTIGATION_REJECTIONS } from "../config";
import { JdFitError, type JdFitInvestigationOutcome, type JdFitInvestigationStep, type JdFitRequirement } from "../contracts";
import type { EvidenceRecord } from "../context";
import type { JdFitDeadline } from "../generation";
import { findReportIssues } from "../validation";
import type { InvestigationEvidence } from "./evidence";
import type { InvestigatorModel } from "./model";
import { LAST_TURN_NOTICE, SUBMIT_REMINDER } from "./prompt";
import { SUBMIT_DECLARATION, SUBMIT_TOOL, SubmissionSchema, TOOL_DECLARATIONS, argumentIssues, lookup, type Submission } from "./tools";

const append = <T>() => Annotation<T[]>({ reducer: (left, right) => [...left, ...right], default: () => [] });

/** State of one investigation. Shown handles are what a submission may cite. */
export const InvestigationState = Annotation.Root({
  messages: append<BaseMessage>(),
  shownHandles: append<string>(),
  shownLabels: append<string>(),
  steps: append<JdFitInvestigationStep>(),
  turns: Annotation<number>({ reducer: (_, next) => next, default: () => 0 }),
  rejections: Annotation<number>({ reducer: (_, next) => next, default: () => 0 }),
  submission: Annotation<Submission | null>({ reducer: (_, next) => next, default: () => null }),
  outcome: Annotation<JdFitInvestigationOutcome | null>({ reducer: (_, next) => next, default: () => null }),
});
type State = typeof InvestigationState.State;
type Update = typeof InvestigationState.Update;

export interface InvestigationGraphInput {
  requirement: JdFitRequirement;
  /** True when the requirement's computed years are below its minimum, so strong is never accepted. */
  belowMinimum: boolean;
  evidence: InvestigationEvidence;
  model: InvestigatorModel;
  deadline: JdFitDeadline;
  signal: AbortSignal;
  maxTurns: number;
  now: number;
}

function lastCalls(state: State) {
  const last = state.messages.at(-1);
  return last instanceof AIMessage ? (last.tool_calls ?? []) : [];
}

function answer(call: { id?: string; name: string }, content: string) {
  return new ToolMessage({ tool_call_id: call.id ?? call.name, name: call.name, content });
}

/** Problems with a submission, checked by the report's own rules against only the passages this agent was shown. */
export function submissionIssues(submission: Submission, input: Pick<InvestigationGraphInput, "requirement" | "belowMinimum">, shown: EvidenceRecord[]) {
  const id = input.requirement.requirement_id;
  const issues = findReportIssues({ assessments: [{ requirement_id: id, ...submission }] }, [input.requirement], shown);
  if (submission.fit === "strong" && input.belowMinimum) issues.push(`${id}: the computed years are below the stated minimum, so it cannot be strong.`);
  return issues;
}

/**
 * The investigation graph (design D3):
 *
 *   START -> agent -> tools -> agent ...
 *              \-> validate -> END, or back to agent with the issues
 *
 * Every way of ending sets `outcome`. A model or deadline failure ends the graph with its history instead of throwing.
 */
export function buildInvestigationGraph(input: InvestigationGraphInput) {
  const { evidence, model, deadline, signal, maxTurns, now, requirement } = input;

  const agent = async (state: State): Promise<Update> => {
    const turns = state.turns + 1;
    const last = turns >= maxTurns;
    const notice = last ? [new HumanMessage(LAST_TURN_NOTICE)] : [];
    try {
      const reply = await deadline.race(
        model.invoke({ messages: [...state.messages, ...notice], tools: last ? [SUBMIT_DECLARATION] : TOOL_DECLARATIONS, signal }),
        "investigation",
      );
      return { messages: [...notice, reply], turns };
    } catch (error) {
      const timedOut = signal.aborted || (error instanceof JdFitError && error.code === "deadline-exceeded");
      return { messages: notice, turns, outcome: timedOut ? "timed-out" : "failed" };
    }
  };

  const tools = async (state: State): Promise<Update> => {
    const calls = lastCalls(state);
    if (calls.length === 0) return { messages: [new HumanMessage(SUBMIT_REMINDER)] };
    const context = { evidence, deadline, requirement, shownLabels: new Set(state.shownLabels), now };
    try {
      const results = await Promise.all(calls.map((call) => lookup(call.name, call.args, context)));
      return {
        messages: calls.map((call, index) => answer(call, results[index].content)),
        shownHandles: results.flatMap((result) => result.handles),
        shownLabels: results.flatMap((result) => result.labels),
        steps: results.flatMap((result) => (result.step ? [result.step] : [])),
      };
    } catch {
      return { outcome: "timed-out" };
    }
  };

  const validate = (state: State): Update => {
    const calls = lastCalls(state);
    const submitted = calls.find((call) => call.name === SUBMIT_TOOL)!;
    const parsed = SubmissionSchema.safeParse(submitted.args);
    const shown = [...new Set(state.shownHandles)].map((handle) => evidence.record(handle)).filter((record): record is EvidenceRecord => Boolean(record));
    const issues = parsed.success ? submissionIssues(parsed.data, input, shown) : [`Invalid arguments. ${argumentIssues(parsed.error)}`];
    if (parsed.success && issues.length === 0) return { submission: parsed.data, outcome: "accepted" };
    const rejections = state.rejections + 1;
    return {
      rejections,
      messages: calls.map((call) => answer(call, JSON.stringify(call === submitted ? { accepted: false, issues } : { error: "Not run: submit_assessment was called in the same turn." }))),
      ...(rejections > JD_FIT_INVESTIGATION_REJECTIONS ? { outcome: "rejected" as const } : {}),
    };
  };

  const outOfTurns = (): Update => ({ outcome: "out-of-turns" });
  const again = (state: State) => (state.outcome ? END : state.turns >= maxTurns ? "outOfTurns" : "agent");

  return new StateGraph(InvestigationState)
    .addNode("agent", agent)
    .addNode("tools", tools)
    .addNode("validate", validate)
    .addNode("outOfTurns", outOfTurns)
    .addEdge(START, "agent")
    .addConditionalEdges("agent", (state) => (state.outcome ? END : lastCalls(state).some((call) => call.name === SUBMIT_TOOL) ? "validate" : "tools"), ["validate", "tools", END])
    .addConditionalEdges("tools", again, ["agent", "outOfTurns", END])
    .addConditionalEdges("validate", again, ["agent", "outOfTurns", END])
    .addEdge("outOfTurns", END)
    .compile();
}
