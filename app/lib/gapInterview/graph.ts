/**
 * The interview (design D3):
 *
 *   START -> prepare -> interviewer -> ask* -> record -+-> interviewer
 *                                                      +-> notes* -> save -> END, or back to notes
 *
 * `*` pauses for the user and does nothing else, because a resumed node runs again from its start.
 */
import { Annotation, END, START, StateGraph, interrupt } from "@langchain/langgraph";
import type { AgentKind, ThreadGraph } from "../agentThreads";
import { ExperienceApiError } from "../experience/apiRoutes";
import type { InterviewNotes } from "../experience/interviewNotes";
import type { JdFitModelClient } from "../jdFit/generation";
import { disableTracing } from "../jdFit/investigation/model";
import type { JdFitActiveContentRead, JdFitSearch } from "../jdFit/retrieval";
import { WorkspaceRequestError } from "../workspace";
import { GAP_INTERVIEW_FORMAT_VERSION, GAP_INTERVIEW_LEASE_SECONDS, GAP_INTERVIEW_TURN_MS, type GapInterviewLimits } from "./config";
import type { AnswerInterviewRequest, ConfirmedNote, NotesPayload, QuestionPayload } from "./contracts";
import { readInterviewEvidence } from "./evidence";
import { askInterviewer } from "./interviewer";
import { fixedQuestion } from "./questions";
import { InterviewStateSchema, closeOutcomes, exchangesOf, nextOpen, orderRequirements, proposedNotes, type AnswersState, type Exchange, type InterviewState } from "./state";

const channels = Annotation.Root({
  job_title: Annotation<InterviewState["job_title"]>,
  started_at: Annotation<InterviewState["started_at"]>,
  requirements: Annotation<InterviewState["requirements"]>,
  evidence: Annotation<InterviewState["evidence"]>,
  experiences: Annotation<InterviewState["experiences"]>,
  outcomes: Annotation<InterviewState["outcomes"]>,
  exchanges: Annotation<InterviewState["exchanges"]>,
  question: Annotation<InterviewState["question"]>,
  reply: Annotation<InterviewState["reply"]>,
  stopping: Annotation<InterviewState["stopping"]>,
  notes_shown: Annotation<InterviewState["notes_shown"]>,
  confirmed: Annotation<InterviewState["confirmed"]>,
  save_error: Annotation<InterviewState["save_error"]>,
  notes_source_id: Annotation<InterviewState["notes_source_id"]>,
});

export interface InterviewGraphOptions {
  limits: GapInterviewLimits;
  ttlSeconds: number;
  /** False while interviews are switched off: nothing more is asked, and the answers go to the notes check. */
  enabled: boolean;
  client: () => JdFitModelClient;
  model?: string;
  callMs?: number;
  search: JdFitSearch;
  readActiveContent: JdFitActiveContentRead;
  /** Stores the notes file. Equal notes must return the same source. */
  saveNotes: (notes: InterviewNotes) => Promise<{ source_id: string }>;
  log?: (message: string) => void;
}

/** The confirmed answers as notes, grouped by job or project in the order they were given. */
export function notesOf(state: Pick<AnswersState, "started_at" | "experiences">, items: ConfirmedNote[]): InterviewNotes {
  const sections = new Map<string, InterviewNotes["sections"][number]>();
  for (const { text, context } of items) {
    const experience = context && "experience_id" in context ? state.experiences.find((item) => item.experience_id === context.experience_id) : undefined;
    const about = experience ? { title: experience.title, role: experience.role, organization: experience.organization } : context && "name" in context ? context : null;
    const key = JSON.stringify(about);
    sections.set(key, { context: about, answers: [...(sections.get(key)?.answers ?? []), text] });
  }
  return { startedAt: new Date(state.started_at), sections: [...sections.values()] };
}

/** A refusal the user can act on: the message to show. Anything else is a fault, and the step may run again. */
export function saveRefusal(error: unknown) {
  return (error instanceof ExperienceApiError || error instanceof WorkspaceRequestError) && error.status < 500 ? { code: error.code, message: error.message } : null;
}

export function interviewKind(options: InterviewGraphOptions): AgentKind<typeof InterviewStateSchema.shape> {
  const { limits } = options;

  const prepare = async (state: InterviewState): Promise<Partial<InterviewState>> => {
    const requirements = orderRequirements(state.requirements);
    return { requirements, ...(await readInterviewEvidence(requirements, options, options.log)) };
  };

  const interviewer = (modelAllowed: boolean) => async (state: InterviewState): Promise<Partial<InterviewState>> => {
    const last = state.exchanges.at(-1);
    const unread = last?.action === "answer" && last.decision === null ? last : null;
    const answered = unread ? state.requirements.find((item) => item.requirement_id === unread.requirement_id)! : null;
    const asked = state.exchanges.length;
    const next = asked < limits.questions ? (nextOpen(state) ?? null) : null;
    const mayFollowUp = asked < limits.questions && answered !== null && exchangesOf(state, answered.requirement_id).length < limits.questionsPerRequirement;
    const usable = options.enabled && modelAllowed;
    const reply = usable && (answered || next) ? await askInterviewer({ state, answered, mayFollowUp, next }, options) : null;

    let step = reply?.step ?? (usable && next ? "move_on" : "finish");
    // The one fixed follow-up is not asked twice about the same requirement.
    if (step === "follow_up" && !reply?.question && exchangesOf(state, answered!.requirement_id).some((item) => item.question === fixedQuestion(answered!, "follow_up"))) {
      step = next ? "move_on" : "finish";
    }
    const exchanges = state.exchanges.map((item): Exchange => {
      if (!answered || item.requirement_id !== answered.requirement_id || item.action !== "answer") return item;
      const reading = reply?.reading;
      const latest = item === unread;
      return {
        ...item,
        ...(latest ? { decision: step } : {}),
        ...(reading
          ? {
              reading: { kind: latest ? reading.kind : (item.reading?.kind ?? "unclear"), keep: reading.keep.includes(item.id), stands_alone: reading.stand_alone.includes(item.id) },
              experience_id: reading.experience_id ?? item.experience_id,
            }
          : {}),
      };
    });
    const outcomes = { ...state.outcomes };
    if (answered && reply?.reading?.kind === "no_experience") outcomes[answered.requirement_id] = "no_experience";
    else if (answered && step === "move_on") outcomes[answered.requirement_id] = "answered";

    if (step === "finish") return { exchanges, outcomes: closeOutcomes({ ...state, exchanges, outcomes }), question: null, stopping: true };
    const about = step === "follow_up" ? answered! : next!;
    return {
      exchanges,
      outcomes,
      question: {
        id: `q${asked + 1}`,
        requirement_id: about.requirement_id,
        text: reply?.question ?? fixedQuestion(about, step === "follow_up" ? "follow_up" : "opening"),
        fixed: !reply?.question,
        replaced_question: reply?.replaced_question ?? null,
      },
    };
  };

  const ask = ({ question }: InterviewState): Partial<InterviewState> => {
    const payload: QuestionPayload = { requirement_id: question!.requirement_id, text: question!.text };
    return { reply: interrupt({ id: question!.id, type: "question", ...payload }) };
  };

  const record = (state: InterviewState): Partial<InterviewState> => {
    const { action, ...rest } = state.reply as AnswerInterviewRequest;
    const question = state.question!;
    const exchanges: Exchange[] = [
      ...state.exchanges,
      {
        id: question.id,
        requirement_id: question.requirement_id,
        question: question.text,
        fixed: question.fixed,
        replaced_question: question.replaced_question,
        action,
        text: "text" in rest ? rest.text : null,
        reading: null,
        decision: null,
        experience_id: null,
      },
    ];
    const outcomes = { ...state.outcomes };
    if (action === "no_experience") outcomes[question.requirement_id] = "no_experience";
    if (action === "skip") outcomes[question.requirement_id] = "skipped";
    const after = { ...state, exchanges, outcomes };
    // An answer still has to be read. Without one, there is nothing left to do when no other question may follow.
    const stopping = action === "finish" || (action !== "answer" && (exchanges.length >= limits.questions || !nextOpen(after)));
    return { exchanges, outcomes: stopping ? closeOutcomes(after) : outcomes, question: null, reply: null, stopping };
  };

  const notes = (state: InterviewState): Partial<InterviewState> => {
    const payload: NotesPayload = { proposed: proposedNotes(state), experiences: state.experiences, error: state.save_error };
    const id = `notes-${state.notes_shown + 1}`;
    return { confirmed: interrupt<unknown, ConfirmedNote[]>({ id, type: "notes", ...payload }), notes_shown: state.notes_shown + 1 };
  };

  const save = async (state: InterviewState): Promise<Partial<InterviewState>> => {
    const items = state.confirmed ?? [];
    if (items.length === 0) return { save_error: null };
    try {
      return { notes_source_id: (await options.saveNotes(notesOf(state, items))).source_id, save_error: null };
    } catch (error) {
      const refusal = saveRefusal(error);
      if (!refusal) throw error;
      return { save_error: refusal };
    }
  };

  const afterQuestions = (state: InterviewState) => (proposedNotes(state).length > 0 ? "notes" : END);

  return {
    kind: "gap-interview",
    formatVersion: GAP_INTERVIEW_FORMAT_VERSION,
    state: InterviewStateSchema,
    leaseSeconds: GAP_INTERVIEW_LEASE_SECONDS,
    turnTimeoutMs: GAP_INTERVIEW_TURN_MS,
    ttlSeconds: options.ttlSeconds,
    build: ({ checkpointer, modelAllowed }) => {
      disableTracing();
      return new StateGraph(channels)
        .addNode("prepare", prepare)
        .addNode("interviewer", interviewer(modelAllowed))
        .addNode("ask", ask)
        .addNode("record", record)
        .addNode("notes", notes)
        .addNode("save", save)
        .addEdge(START, "prepare")
        .addEdge("prepare", "interviewer")
        .addConditionalEdges("interviewer", (state) => (state.stopping ? afterQuestions(state) : "ask"), ["ask", "notes", END])
        .addEdge("ask", "record")
        .addConditionalEdges("record", (state) => (state.stopping ? afterQuestions(state) : "interviewer"), ["interviewer", "notes", END])
        .addEdge("notes", "save")
        .addConditionalEdges("save", (state) => (state.save_error ? "notes" : END), ["notes", END])
        .compile({ checkpointer }) as unknown as ThreadGraph;
    },
  };
}

/** The first saved state of an interview. */
export function initialState(input: { job_title: string; requirements: InterviewState["requirements"] }, startedAt: Date): InterviewState {
  return {
    ...input,
    started_at: startedAt.toISOString(),
    evidence: {},
    experiences: [],
    outcomes: Object.fromEntries(input.requirements.map((requirement) => [requirement.requirement_id, "open" as const])),
    exchanges: [],
    question: null,
    reply: null,
    stopping: false,
    notes_shown: 0,
    confirmed: null,
    save_error: null,
    notes_source_id: null,
  };
}
