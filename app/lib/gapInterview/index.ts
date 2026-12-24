/** The gap interviewer for the routes and for other features (design D8). */
import { AgentThreadError, agentThreads, type AgentThread, type AgentThreadView } from "../agentThreads";
import { ExperienceApiError } from "../experience/apiRoutes";
import { saveInterviewNotesSource, type InterviewNotes } from "../experience/interviewNotes";
import { getJdFitModelClient, type JdFitModelClient } from "../jdFit/generation";
import { approvedActiveContentRead, approvedEvidenceSearch, mapWithConcurrency, type JdFitActiveContentRead, type JdFitSearch } from "../jdFit/retrieval";
import { consumeDemoQuota, scopeOf, type WorkspaceContext } from "../workspace";
import type { AgentThreadClient } from "../agentThreads";
import { gapInterviewLimits, gapInterviewTtlSeconds, gapInterviewsEnabled, type GapInterviewLimits } from "./config";
import {
  InterviewError,
  parseAnswerRequest,
  parseNotesRequest,
  parseStartRequest,
  type AnswerInterviewRequest,
  type ConfirmedNote,
  type InterviewStage,
  type InterviewView,
  type NotesPayload,
  type QuestionPayload,
  type SaveInterviewNotesRequest,
  type StartInterviewRequest,
} from "./contracts";
import { initialState, interviewKind, notesOf } from "./graph";
import { exchangesOf, proposedNotes, readSavedAnswers, type AnswersState, type InterviewState } from "./state";

export * from "./contracts";
export { gapInterviewsEnabled } from "./config";

/** Replaced in tests and evaluations; the routes pass none. */
export interface InterviewDependencies {
  client?: () => JdFitModelClient;
  model?: string;
  callMs?: number;
  search?: JdFitSearch;
  readActiveContent?: JdFitActiveContentRead;
  saveNotes?: (notes: InterviewNotes) => Promise<{ source_id: string }>;
  enabled?: boolean;
  limits?: GapInterviewLimits;
  now?: () => Date;
  log?: (message: string) => void;
}

/** Conversations shown in the list; unfinished ones, at most ten, always come first. */
const LISTED = 20;
/** The pause of an interview that this version can only read and save. */
const SAVED_ONLY = "notes-saved-only";

type Thread = AgentThreadView<Partial<InterviewState>>;

function open(workspace: WorkspaceContext, dependencies: InterviewDependencies) {
  const limits = dependencies.limits ?? gapInterviewLimits(workspace.mode === "demo");
  const enabled = dependencies.enabled ?? gapInterviewsEnabled();
  const saveNotes = dependencies.saveNotes ?? (async (notes: InterviewNotes) => ({ source_id: (await saveInterviewNotesSource(notes, workspace)).source.id }));
  const kind = interviewKind({
    limits,
    enabled,
    ttlSeconds: gapInterviewTtlSeconds(),
    client: dependencies.client ?? getJdFitModelClient,
    model: dependencies.model,
    callMs: dependencies.callMs,
    search: dependencies.search ?? approvedEvidenceSearch(workspace),
    readActiveContent: dependencies.readActiveContent ?? approvedActiveContentRead(workspace),
    saveNotes,
    log: dependencies.log,
  });
  return { limits, enabled, saveNotes, threads: agentThreads(scopeOf<AgentThreadClient>(workspace), kind) };
}

/** Saved-conversation errors in the interview's own terms. */
async function translate<T>(work: Promise<T>): Promise<T> {
  try {
    return await work;
  } catch (error) {
    if (!(error instanceof AgentThreadError)) throw error;
    switch (error.code) {
      case "not-found":
        throw new InterviewError("interview-not-found", "This interview does not exist or has expired.", 404);
      case "question-changed":
        throw new InterviewError("question-changed", "This question has already been answered. Reload to see where the interview is.", 409);
      case "cannot-continue":
        throw new InterviewError("cannot-continue", "The app has changed since this interview was saved, so it cannot continue. You can still save or delete your answers.", 409);
      case "limit":
        throw new InterviewError("too-many-interviews", "You have too many open interviews. Finish or delete one first.", 409);
      default:
        throw new InterviewError("interview-failed", "The interview could not be saved just now. Try again.", 503);
    }
  }
}

/** The status of each notes file that still exists. */
async function sourceStatuses(ids: string[], workspace: WorkspaceContext): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const { data, error } = await workspace.client.from("experience_sources").select("id, status, active_revision_id").eq("workspace_id", workspace.workspaceId).is("deleted_at", null).in("id", ids);
  if (error) throw new Error("Failed to read the notes files of interviews.");
  // A file being changed again keeps its indexed version, so it still counts as evidence.
  return new Map((data ?? []).map((row) => [row.id as string, row.active_revision_id ? "indexed" : (row.status as string)]));
}

const isLost = (thread: AgentThread) => thread.status === "running" && (!thread.lease_expires_at || Date.parse(thread.lease_expires_at) <= Date.now());

function stageOf(view: Thread, sourceId: string | null, statuses: ReadonlyMap<string, string>): InterviewStage {
  const { status, pending } = view.thread;
  if (sourceId) {
    const file = statuses.get(sourceId);
    return file === undefined || file === "indexed" ? "finished" : "awaiting_review";
  }
  if (status === "failed") return "failed";
  if (status === "finished") return "finished";
  return pending?.type === "notes" ? "checking_notes" : "asking";
}

function describe(view: Thread, statuses: ReadonlyMap<string, string>, savedAs: string | null = null): InterviewView {
  const { thread } = view;
  const saved: AnswersState | null = view.continuable && view.state?.exchanges ? (view.state as InterviewState) : readSavedAnswers(view.raw);
  // Before the first step is saved, the interview is only its accepted input.
  const input = (thread.pending_input ?? {}) as Partial<InterviewState>;
  const requirements = saved?.requirements ?? (Array.isArray(input.requirements) ? input.requirements : []);
  const sourceId = savedAs ?? view.state?.notes_source_id ?? (typeof view.raw?.notes_source_id === "string" ? view.raw.notes_source_id : null);

  let stage = stageOf(view, sourceId, statuses);
  let pending: InterviewView["pending"] = null;
  if (thread.status === "waiting" && view.continuable) {
    const { id, type, ...payload } = thread.pending!;
    pending = type === "notes" ? { id, type, payload: payload as unknown as NotesPayload } : { id, type: "question", payload: payload as unknown as QuestionPayload };
  } else if (!view.continuable && !sourceId && stage !== "finished") {
    const proposed = saved ? proposedNotes(saved) : [];
    stage = proposed.length > 0 ? "checking_notes" : "failed";
    if (proposed.length > 0) pending = { id: SAVED_ONLY, type: "notes", payload: { proposed, experiences: saved!.experiences, error: null } };
  }
  return {
    interview_id: thread.id,
    path: `/interview/${thread.id}`,
    job_title: thread.title,
    updated_at: thread.updated_at,
    stage,
    pending,
    requirements: requirements.map(({ requirement_id, text, importance }) => ({
      requirement_id,
      text,
      importance,
      outcome: saved?.outcomes[requirement_id] ?? "open",
      questions_asked: (saved ? exchangesOf(saved, requirement_id).length : 0) + Number(pending?.type === "question" && pending.payload.requirement_id === requirement_id),
    })),
    exchanges: (saved?.exchanges ?? []).map(({ id, requirement_id, question, action, text }) => ({ question_id: id, requirement_id, question, action, text })),
    notes_source_id: sourceId,
  };
}

async function viewOf(view: Thread, workspace: WorkspaceContext) {
  const sourceId = view.raw?.notes_source_id;
  return describe(view, await sourceStatuses(typeof sourceId === "string" ? [sourceId] : [], workspace));
}

/** Starts an interview and asks its first question, or returns the one this caller reference already has. */
export async function startInterview(request: StartInterviewRequest | unknown, workspace: WorkspaceContext, dependencies: InterviewDependencies = {}): Promise<InterviewView> {
  const { limits, enabled, threads } = open(workspace, dependencies);
  const { caller_ref: callerRef, job_title, requirements } = parseStartRequest(request, limits);
  const existing = (await translate(threads.list())).find((thread) => thread.caller_ref === callerRef);
  if (existing) return readInterview(existing.id, workspace, dependencies);
  if (!enabled) throw new InterviewError("interviews-off", "Interviews are switched off.", 403);
  // Before the conversation exists, because the database allows model turns only for interviews it has admitted.
  await consumeDemoQuota(workspace, "interview");
  const input = initialState({ job_title, requirements }, dependencies.now?.() ?? new Date());
  return viewOf(await translate(threads.start({ callerRef, title: job_title, input, usesModel: true })), workspace);
}

/** Applies one reply and returns the next question or the notes check. A repeat of an applied reply changes nothing. */
export async function answerInterview(id: string, request: AnswerInterviewRequest | unknown, workspace: WorkspaceContext, dependencies: InterviewDependencies = {}): Promise<InterviewView> {
  const { question_id: replyTo, ...input } = parseAnswerRequest(request);
  const { enabled, threads } = open(workspace, dependencies);
  // A reply to the notes check would be stored as if it were notes, so only questions may be answered here.
  if (!/^q\d+$/.test(replyTo)) throw new InterviewError("question-changed", "This is not a question that can be answered.", 409);
  return viewOf(await translate(threads.reply(id, { reply_to: replyTo, input, usesModel: enabled && input.action !== "finish" })), workspace);
}

function assertOffered(items: ConfirmedNote[], proposed: NotesPayload) {
  const answers = new Set(proposed.proposed.map((note) => note.answer_id));
  const experiences = new Set(proposed.experiences.map((experience) => experience.experience_id));
  if (items.some((item) => !answers.has(item.answer_id) || (item.context && "experience_id" in item.context && !experiences.has(item.context.experience_id)))) {
    throw new InterviewError("invalid-request", "These notes do not match the answers of this interview.", 400);
  }
  if (items.some((item) => !item.text.trim())) throw new InterviewError("invalid-request", "Write something in each answer, or leave it out.", 400);
}

/** Saves the confirmed answers as a file that still has to be reviewed. With no answers it only ends the interview. */
export async function saveInterviewNotes(id: string, request: SaveInterviewNotesRequest | unknown, workspace: WorkspaceContext, dependencies: InterviewDependencies = {}): Promise<InterviewView> {
  const { question_id: replyTo, items } = parseNotesRequest(request);
  const { threads, saveNotes } = open(workspace, dependencies);
  if (!replyTo.startsWith("notes-")) throw new InterviewError("question-changed", "The interview is still asking questions.", 409);
  const before = await translate(threads.read(id));
  const saved = before.continuable ? (before.state as InterviewState | null) : readSavedAnswers(before.raw);
  if (!saved) throw new InterviewError("question-changed", "There are no notes to save yet.", 409);
  assertOffered(items, { proposed: proposedNotes(saved), experiences: saved.experiences, error: null });
  if (before.continuable) return viewOf(await translate(threads.reply(id, { reply_to: replyTo, input: items, usesModel: false })), workspace);
  if (items.length === 0) throw new ExperienceApiError("notes-empty", "There is nothing to save in these notes.", 400);
  const { source_id: sourceId } = await saveNotes(notesOf(saved, items));
  return describe(before, await sourceStatuses([sourceId], workspace), sourceId);
}

/** The interview as it stands. A reply whose turn was lost with its server is worked through first. */
export async function readInterview(id: string, workspace: WorkspaceContext, dependencies: InterviewDependencies = {}): Promise<InterviewView> {
  const { threads } = open(workspace, dependencies);
  let view = await translate(threads.read(id));
  if (view.continuable && isLost(view.thread)) view = await threads.recover(id).catch(() => view);
  return viewOf(view, workspace);
}

/** This workspace's interviews, unfinished ones first, then by last activity. */
export async function listInterviews(workspace: WorkspaceContext, dependencies: InterviewDependencies = {}): Promise<InterviewView[]> {
  const { threads } = open(workspace, dependencies);
  const over = (thread: AgentThread) => Number(thread.status === "finished" || thread.status === "failed");
  const listed = (await translate(threads.list())).sort((left, right) => over(left) - over(right)).slice(0, LISTED);
  const views = (
    await mapWithConcurrency(listed, 5, (thread) =>
      // One may be deleted between the two reads.
      threads.read(thread.id).catch((error) => {
        if (error instanceof AgentThreadError && error.code === "not-found") return null;
        throw error;
      }),
    )
  ).filter((view) => view !== null);
  const statuses = await sourceStatuses(views.map((view) => view.raw?.notes_source_id).filter((id) => typeof id === "string"), workspace);
  return views.map((view) => describe(view, statuses));
}

/** Removes the questions, answers and saved state. A notes file that was saved from them stays. */
export async function deleteInterview(id: string, workspace: WorkspaceContext, dependencies: InterviewDependencies = {}): Promise<void> {
  await translate(open(workspace, dependencies).threads.remove(id));
}
