import { z } from "zod";
import { JD_FIT_MAX_KEY_TERMS, JD_FIT_REQUIREMENT_CATEGORIES } from "../jdFit/contracts";
import { GAP_INTERVIEW_MAX_ANSWER_CHARACTERS, type GapInterviewLimits } from "./config";

export type InterviewErrorCode =
  | "invalid-request"
  | "requirement-not-a-gap"
  | "too-many-requirements"
  | "answer-too-long"
  | "interviews-off"
  | "interview-not-found"
  | "question-changed"
  | "cannot-continue"
  | "too-many-interviews"
  | "interview-failed";

export class InterviewError extends Error {
  readonly code: InterviewErrorCode;
  readonly status: number;
  readonly details: Record<string, unknown>;

  constructor(code: InterviewErrorCode, message: string, status: number, details: Record<string, unknown> = {}) {
    super(message);
    this.name = "InterviewError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

/** The labels an interview may be about. Strong is refused. */
export const GAP_INTERVIEW_LABELS = ["partial", "weak", "missing"] as const;

const requirementShape = {
  requirement_id: z.string().regex(/^R[1-9]\d{0,3}$/),
  text: z.string().trim().min(1).max(500),
  importance: z.enum(["required", "preferred"]),
  category: z.enum(JD_FIT_REQUIREMENT_CATEGORIES),
  key_terms: z.array(z.string().min(1).max(200)).max(JD_FIT_MAX_KEY_TERMS),
  years: z.object({ term: z.string().min(1).max(200), minimum: z.number().nonnegative().max(60) }).strict().nullable(),
};

export const InterviewRequirementSchema = z.object({ ...requirementShape, label: z.enum(GAP_INTERVIEW_LABELS) }).strict();
export type InterviewRequirement = z.infer<typeof InterviewRequirementSchema>;

const StartRequestSchema = z
  .object({
    /** Chosen by the caller. The same reference returns the same interview. */
    caller_ref: z.string().trim().min(1).max(200),
    job_title: z.string().trim().max(200),
    requirements: z.array(z.object({ ...requirementShape, label: z.enum([...GAP_INTERVIEW_LABELS, "strong"]) }).strict()).min(1),
  })
  .strict();
export type StartInterviewRequest = z.infer<typeof StartRequestSchema>;

const AnswerRequestSchema = z.discriminatedUnion("action", [
  z.object({ question_id: z.string().min(1).max(50), action: z.literal("answer"), text: z.string() }).strict(),
  z.object({ question_id: z.string().min(1).max(50), action: z.enum(["no_experience", "skip", "finish"]) }).strict(),
]);
export type AnswerInterviewRequest = z.infer<typeof AnswerRequestSchema>;

export const NoteContextSchema = z.union([
  z.object({ experience_id: z.string().min(1).max(20) }).strict(),
  z.object({ name: z.string().trim().min(1).max(200) }).strict(),
]);

/** One answer as the user confirmed it. An answer that is not listed is left out. */
export const ConfirmedNoteSchema = z
  .object({ answer_id: z.string().min(1).max(50), text: z.string(), context: NoteContextSchema.nullable() })
  .strict();
export type ConfirmedNote = z.infer<typeof ConfirmedNoteSchema>;

const NotesRequestSchema = z.object({ question_id: z.string().min(1).max(50), items: z.array(ConfirmedNoteSchema).max(100) }).strict();
export type SaveInterviewNotesRequest = z.infer<typeof NotesRequestSchema>;

function parse<T>(schema: z.ZodType<T>, body: unknown): T {
  const parsed = schema.safeParse(body);
  if (parsed.success) return parsed.data;
  const fields = [...new Set(parsed.error.issues.map((issue) => issue.path.map(String).join(".") || "(body)"))].slice(0, 5);
  throw new InterviewError("invalid-request", `The interview request is not valid: ${fields.join(", ")}.`, 400, { fields });
}

export function parseStartRequest(body: unknown, limits: GapInterviewLimits) {
  const request = parse(StartRequestSchema, body);
  if (request.requirements.length > limits.requirements) {
    throw new InterviewError("too-many-requirements", `Choose at most ${limits.requirements} requirements for one interview.`, 400, { max: limits.requirements });
  }
  if (new Set(request.requirements.map((requirement) => requirement.requirement_id)).size !== request.requirements.length) {
    throw new InterviewError("invalid-request", "Each requirement can be chosen only once.", 400);
  }
  const requirements = request.requirements.map(({ label, ...requirement }) => {
    if (label === "strong") {
      throw new InterviewError("requirement-not-a-gap", "Your files already support one of these requirements, so there is nothing to ask about it.", 400);
    }
    return { ...requirement, label };
  });
  return { ...request, requirements };
}

function assertAnswerLength(text: string) {
  if (text.length > GAP_INTERVIEW_MAX_ANSWER_CHARACTERS) {
    const max = GAP_INTERVIEW_MAX_ANSWER_CHARACTERS;
    throw new InterviewError("answer-too-long", `An answer can have at most ${max.toLocaleString("en-US")} characters; this one has ${text.length.toLocaleString("en-US")}.`, 413, { max, length: text.length });
  }
}

export function parseAnswerRequest(body: unknown): AnswerInterviewRequest {
  const request = parse(AnswerRequestSchema, body);
  if (request.action === "answer") {
    if (!request.text.trim()) throw new InterviewError("invalid-request", "Write an answer, or use one of the other choices.", 400);
    assertAnswerLength(request.text);
  }
  return request;
}

export function parseNotesRequest(body: unknown): SaveInterviewNotesRequest {
  const request = parse(NotesRequestSchema, body);
  for (const item of request.items) assertAnswerLength(item.text);
  if (new Set(request.items.map((item) => item.answer_id)).size !== request.items.length) {
    throw new InterviewError("invalid-request", "Each answer can be saved only once.", 400);
  }
  return request;
}

export type InterviewStage = "asking" | "checking_notes" | "awaiting_review" | "finished" | "failed";
export const INTERVIEW_OUTCOMES = ["open", "answered", "no_experience", "skipped", "not_reached"] as const;
export type InterviewOutcome = (typeof INTERVIEW_OUTCOMES)[number];

/** An answer offered for the notes. Text the user typed; nothing here is model text. */
export interface ProposedNote {
  answer_id: string;
  requirement_id: string;
  text: string;
  /** False: shown as left out, and the user can restore it. */
  included: boolean;
  left_out_because: "no_experience" | "not_useful" | null;
  /** True when the answer may not make sense without its question. */
  unclear: boolean;
  context: z.infer<typeof NoteContextSchema> | null;
}

export interface InterviewExperience {
  experience_id: string;
  title: string;
  role: string | null;
  organization: string | null;
}

export interface QuestionPayload {
  requirement_id: string;
  text: string;
}

export interface NotesPayload {
  proposed: ProposedNote[];
  experiences: InterviewExperience[];
  /** Why the last attempt to save was refused, in words for the user. */
  error: { code: string; message: string } | null;
}

export interface InterviewView {
  interview_id: string;
  path: string;
  job_title: string;
  updated_at: string;
  stage: InterviewStage;
  /** Null while a reply is being worked on, and once the interview is over. */
  pending: { id: string; type: "question"; payload: QuestionPayload } | { id: string; type: "notes"; payload: NotesPayload } | null;
  requirements: Array<{
    requirement_id: string;
    text: string;
    importance: "required" | "preferred";
    outcome: InterviewOutcome;
    questions_asked: number;
  }>;
  exchanges: Array<{
    question_id: string;
    requirement_id: string;
    question: string;
    action: AnswerInterviewRequest["action"];
    text: string | null;
  }>;
  /** A file, not evidence: it counts only once it is reviewed, approved and indexed (`stage` is then `finished`). */
  notes_source_id: string | null;
}
