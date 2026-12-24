/** What the interview pages compute and send, without React, so it can be tested. */
import { GAP_INTERVIEW_MAX_ANSWER_CHARACTERS } from "./config";
import type { ConfirmedNote, InterviewExperience, InterviewView, NotesPayload, ProposedNote } from "./contracts";

export const INTERVIEWS_ENDPOINT = "/api/interviews";

export type InterviewResult<T> = { ok: true; value: T } | { ok: false; status: number; message: string };

/** One request. Never throws: a lost connection comes back with status 0. */
export async function requestInterviews<T>(path: string, key: "interview" | "interviews", body?: unknown): Promise<InterviewResult<T>> {
  try {
    const response = await fetch(`${INTERVIEWS_ENDPOINT}${path}`, {
      cache: "no-store",
      ...(body === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
    });
    const data = (await response.json().catch(() => null)) as Record<string, unknown> | null;
    if (response.ok && data?.[key]) return { ok: true, value: data[key] as T };
    const message = (data?.error as { message?: unknown } | undefined)?.message;
    return { ok: false, status: response.ok ? 500 : response.status, message: typeof message === "string" && message ? message : "The server could not answer just now." };
  } catch {
    return { ok: false, status: 0, message: "Could not reach the server. Check your connection." };
  }
}

/** "Requirement 2 of 5" for the waiting question, or null. */
export function questionProgress(view: InterviewView): { requirement: InterviewView["requirements"][number]; label: string } | null {
  if (view.pending?.type !== "question") return null;
  const { requirement_id: id } = view.pending.payload;
  const index = view.requirements.findIndex((requirement) => requirement.requirement_id === id);
  return index < 0 ? null : { requirement: view.requirements[index], label: `Requirement ${index + 1} of ${view.requirements.length}` };
}

/** What the list on Fit Check says about an interview, and where it leads. Null when it need not be listed. */
export function listedInterview(view: InterviewView): { status: string; action: string; href: string } | null {
  const href = `/interview/${view.interview_id}`;
  switch (view.stage) {
    case "asking":
      return { status: questionProgress(view)?.label ?? "Preparing the next question", action: "Continue", href };
    case "checking_notes":
      return { status: "Questions finished, notes not saved yet", action: "Continue", href };
    case "awaiting_review":
      return { status: "Notes saved, waiting for your review", action: "Review notes", href: `/experience/${view.notes_source_id}` };
    case "failed":
      return { status: "This interview can no longer be continued", action: "Open", href };
    case "finished":
      return view.notes_source_id ? { status: "Finished", action: "Open", href } : null;
  }
}

/** Every interview that still needs something, and the newest finished one that saved notes, for "Evaluate again". */
export function interviewsToList(views: readonly InterviewView[]) {
  const finished = views.find((view) => view.stage === "finished" && view.notes_source_id);
  return views.flatMap((view) => {
    const listed = view.stage === "finished" && view !== finished ? null : listedInterview(view);
    return listed ? [{ view, ...listed }] : [];
  });
}

/** A proposed note while the user edits it. `choice` is "none", "name" or an experience id with the prefix "exp:". */
export interface NoteDraft {
  answer_id: string;
  requirement_id: string;
  proposed: string;
  text: string;
  included: boolean;
  left_out_because: ProposedNote["left_out_because"];
  unclear: boolean;
  choice: string;
  name: string;
}

export function noteDrafts(payload: NotesPayload): NoteDraft[] {
  return payload.proposed.map(({ context, text, ...note }) => {
    const name = context && "name" in context ? context.name : "";
    return {
      answer_id: note.answer_id,
      requirement_id: note.requirement_id,
      proposed: text,
      text,
      included: note.included,
      left_out_because: note.left_out_because,
      unclear: note.unclear,
      choice: context && "experience_id" in context ? `exp:${context.experience_id}` : name ? "name" : "none",
      name,
    };
  });
}

export const experienceName = ({ title, role, organization }: InterviewExperience) => [...new Set([title, role, organization])].filter(Boolean).join(" · ");

/**
 * The notes by job or project: approved experiences first, then the ones with a typed name, then the rest. Typed names
 * share a group, so that a note does not move under the pointer while its name is written.
 */
export function noteGroups(drafts: readonly NoteDraft[], experiences: readonly InterviewExperience[], titles: { name: string; none: string }) {
  const known = experiences.map((experience) => ({ key: `exp:${experience.experience_id}`, title: experienceName(experience) }));
  return [...known, { key: "name", title: titles.name }, { key: "none", title: titles.none }]
    .map((group) => ({ ...group, notes: drafts.filter((draft) => draft.choice === group.key) }))
    .filter((group) => group.notes.length > 0);
}

/** Why an included note cannot be saved as it is, or null. */
export function noteProblem(draft: NoteDraft): string | null {
  if (!draft.included) return null;
  if (!draft.text.trim()) return "Write something, or leave this one out.";
  if (draft.text.length > GAP_INTERVIEW_MAX_ANSWER_CHARACTERS) return tooLong(draft.text);
  if (draft.choice === "name" && !draft.name.trim()) return "Type the name of the job or project, or choose another option.";
  return null;
}

export const tooLong = (text: string) =>
  `Use at most ${GAP_INTERVIEW_MAX_ANSWER_CHARACTERS.toLocaleString("en-US")} characters. This has ${text.length.toLocaleString("en-US")}.`;

/** The answer may not make sense without its question, and the user has not changed it yet. */
export const stillUnclear = (draft: NoteDraft) => draft.included && draft.unclear && draft.text.trim() === draft.proposed.trim();

export function confirmedNotes(drafts: readonly NoteDraft[]): ConfirmedNote[] {
  return drafts
    .filter((draft) => draft.included)
    .map((draft) => ({
      answer_id: draft.answer_id,
      text: draft.text.trim(),
      context: draft.choice === "none" ? null : draft.choice === "name" ? { name: draft.name.trim() } : { experience_id: draft.choice.slice(4) },
    }));
}
