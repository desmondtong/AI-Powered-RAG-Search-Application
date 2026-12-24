import { z } from "zod";
import { INTERVIEW_OUTCOMES, InterviewRequirementSchema, NoteContextSchema, ConfirmedNoteSchema, type InterviewOutcome, type ProposedNote } from "./contracts";

/** How the last answer was read. */
export const ANSWER_KINDS = ["experience", "no_experience", "unclear", "off_topic", "wants_to_stop"] as const;
export type AnswerKind = (typeof ANSWER_KINDS)[number];

const readingSchema = z.object({ kind: z.enum(ANSWER_KINDS), keep: z.boolean(), stands_alone: z.boolean() }).strict();

const exchangeSchema = z
  .object({
    id: z.string(),
    requirement_id: z.string(),
    question: z.string(),
    /** True when the question is one of the fixed ones, not the model's. */
    fixed: z.boolean(),
    /** The model's question that the check refused, for the evaluation. Never shown. */
    replaced_question: z.string().nullable(),
    action: z.enum(["answer", "no_experience", "skip", "finish"]),
    text: z.string().nullable(),
    /** Null until the model has read the answer, and for good when it could not. */
    reading: readingSchema.nullable(),
    /** What followed: another question here, the next requirement, or the end. */
    decision: z.enum(["follow_up", "move_on", "finish"]).nullable(),
    experience_id: z.string().nullable(),
  })
  .strict();
export type Exchange = z.infer<typeof exchangeSchema>;

const questionSchema = z
  .object({ id: z.string(), requirement_id: z.string(), text: z.string(), fixed: z.boolean(), replaced_question: z.string().nullable() })
  .strict();
export type WaitingQuestion = z.infer<typeof questionSchema>;

const experienceSchema = z.object({ experience_id: z.string(), title: z.string(), role: z.string().nullable(), organization: z.string().nullable() }).strict();

/** Everything saved about an interview. Plain JSON, last value wins. */
export const InterviewStateSchema = z.object({
  job_title: z.string(),
  started_at: z.iso.datetime(),
  requirements: z.array(InterviewRequirementSchema).max(100),
  /** What the user's files already say, by requirement. */
  evidence: z.record(z.string(), z.array(z.object({ text: z.string(), experience_id: z.string().nullable() }).strict())),
  experiences: z.array(experienceSchema),
  outcomes: z.record(z.string(), z.enum(INTERVIEW_OUTCOMES)),
  exchanges: z.array(exchangeSchema).max(200),
  question: questionSchema.nullable(),
  /** The user's reply on its way from the pause to the step that stores it. */
  reply: z.unknown(),
  stopping: z.boolean(),
  /** Counts the times the notes were shown, because every pause needs an id of its own. */
  notes_shown: z.number().int().min(0),
  confirmed: z.array(ConfirmedNoteSchema).nullable(),
  save_error: z.object({ code: z.string(), message: z.string() }).strict().nullable(),
  notes_source_id: z.string().nullable(),
});
export type InterviewState = z.infer<typeof InterviewStateSchema>;
export type AnswersState = Pick<InterviewState, "started_at" | "requirements" | "experiences" | "outcomes" | "exchanges" | "confirmed">;

/** What can still be read from an interview that another version saved, so that its answers are not lost. */
export function readSavedAnswers(raw: Record<string, unknown> | null): AnswersState | null {
  const parsed = z
    .object({
      started_at: z.iso.datetime(),
      requirements: z.array(z.looseObject({ requirement_id: z.string(), text: z.string(), importance: z.enum(["required", "preferred"]).catch("required") })).catch([]),
      experiences: z.array(experienceSchema).catch([]),
      outcomes: z.record(z.string(), z.enum(INTERVIEW_OUTCOMES)).catch({}),
      exchanges: z.array(
        z.looseObject({
          id: z.string(),
          requirement_id: z.string(),
          question: z.string().catch(""),
          action: exchangeSchema.shape.action.catch("answer"),
          text: z.string().nullable().catch(null),
          reading: readingSchema.nullable().catch(null),
          experience_id: z.string().nullable().catch(null),
        }),
      ),
    })
    .safeParse(raw);
  return parsed.success ? ({ ...parsed.data, confirmed: null } as unknown as AnswersState) : null;
}

/** Must-haves first, in job description order within each. */
export function orderRequirements(requirements: InterviewState["requirements"]) {
  const place = (requirement: InterviewState["requirements"][number]) => (requirement.importance === "required" ? 0 : 10_000) + Number(requirement.requirement_id.slice(1));
  return [...requirements].sort((left, right) => place(left) - place(right));
}

export const exchangesOf = (state: Pick<InterviewState, "exchanges">, requirementId: string) =>
  state.exchanges.filter((exchange) => exchange.requirement_id === requirementId);

/** The next requirement nobody has asked about. */
export const nextOpen = (state: Pick<InterviewState, "requirements" | "outcomes" | "exchanges">) =>
  state.requirements.find((requirement) => (state.outcomes[requirement.requirement_id] ?? "open") === "open" && exchangesOf(state, requirement.requirement_id).length === 0);

/** Outcomes once no more questions follow. */
export function closeOutcomes(state: Pick<InterviewState, "requirements" | "outcomes" | "exchanges">): InterviewState["outcomes"] {
  return Object.fromEntries(
    state.requirements.map(({ requirement_id: id }) => {
      const outcome = state.outcomes[id] ?? "open";
      if (outcome !== "open") return [id, outcome];
      const exchanges = exchangesOf(state, id);
      const closed: InterviewOutcome = exchanges.some((exchange) => exchange.action === "answer" && exchange.reading?.kind !== "wants_to_stop") ? "answered" : exchanges.length > 0 ? "skipped" : "not_reached";
      return [id, closed];
    }),
  );
}

/**
 * The answers offered for the notes, all in the user's words. A "no" is never offered. Earlier answers about a
 * requirement that ended in a "no" are offered as left out: "we brought in a chatbot" would read as experience once
 * "another team did it" is gone.
 */
export function proposedNotes(state: AnswersState): ProposedNote[] {
  const confirmed = state.confirmed && new Map(state.confirmed.map((item) => [item.answer_id, item]));
  return state.exchanges.flatMap((exchange): ProposedNote[] => {
    if (exchange.action !== "answer" || !exchange.text?.trim()) return [];
    const { reading } = exchange;
    if (reading?.kind === "no_experience" || (reading?.kind === "wants_to_stop" && !reading.keep)) return [];
    const edited = confirmed?.get(exchange.id);
    const reason = state.outcomes[exchange.requirement_id] === "no_experience" ? "no_experience" : reading && !reading.keep ? "not_useful" : null;
    const included = confirmed ? edited !== undefined : reason === null;
    return [
      {
        answer_id: exchange.id,
        requirement_id: exchange.requirement_id,
        text: edited?.text ?? exchange.text,
        included,
        left_out_because: included ? null : reason,
        unclear: !reading?.stands_alone,
        context: edited ? edited.context : exchange.experience_id ? { experience_id: exchange.experience_id } : null,
      },
    ];
  });
}

export type NoteContext = z.infer<typeof NoteContextSchema>;
