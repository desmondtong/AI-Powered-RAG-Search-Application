"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import LeaveWarning from "@/app/components/LeaveWarning";
import { useNotice } from "@/app/components/NoticeProvider";
import { useWorkspaceSummary } from "@/app/components/WorkspaceSummaryProvider";
import { WarningIcon } from "@/app/components/icons";
import { Button, Card } from "@/app/experience/_components/ui";
import { autostartKey } from "@/app/lib/experience/uploadUi";
import { INTERVIEW } from "@/app/lib/experience/workspace/copy";
import type { InterviewView, NotesPayload } from "@/app/lib/gapInterview/contracts";
import { confirmedNotes, experienceName, noteDrafts, noteGroups, noteProblem, requestInterviews, stillUnclear, type NoteDraft } from "@/app/lib/gapInterview/ui";
import Outcomes from "./Outcomes";

const FIELD = "w-full rounded-control border border-hairline-strong bg-card text-ink focus:border-cobalt focus:outline-none disabled:bg-disabled-bg disabled:text-disabled-text";

/**
 * The user's answers before they become a file. Edits live here until they are saved. A refused save, such as a full
 * demo workspace, keeps them and shows the reason; a successful one hands the file to its page, which extracts and
 * parses it like an upload.
 */
export default function NotesCheck({
  view,
  questionId,
  payload,
  onView,
  onMissing,
  onReload,
}: {
  view: InterviewView;
  questionId: string;
  payload: NotesPayload;
  onView: (view: InterviewView) => void;
  onMissing: () => void;
  onReload: () => Promise<void>;
}) {
  const router = useRouter();
  const notice = useNotice();
  const { refresh } = useWorkspaceSummary();
  const [notes, setNotes] = useState(() => noteDrafts(payload));
  const [edited, setEdited] = useState(false);
  const [checked, setChecked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const change = (id: string, patch: Partial<NoteDraft>) => {
    setEdited(true);
    setNotes((current) => current.map((note) => (note.answer_id === id ? { ...note, ...patch } : note)));
  };
  const included = notes.filter((note) => note.included).length;
  const problems = notes.filter((note) => noteProblem(note) !== null);
  const error = failure ?? payload.error?.message ?? null;

  const save = async () => {
    setChecked(true);
    if (problems.length > 0) {
      document.getElementById(`note-${problems[0].answer_id}`)?.focus();
      return;
    }
    setSaving(true);
    setFailure(null);
    const result = await requestInterviews<InterviewView>(`/${encodeURIComponent(view.interview_id)}/notes`, "interview", {
      question_id: questionId,
      items: confirmedNotes(notes),
    });
    setSaving(false);
    if (!result.ok) {
      if (result.status === 404) onMissing();
      else {
        setFailure(result.message);
        if (result.status === 409) await onReload();
      }
      return;
    }
    const sourceId = result.value.stage === "checking_notes" ? null : result.value.notes_source_id;
    if (sourceId) {
      try {
        sessionStorage.setItem(autostartKey(sourceId), "1");
      } catch {
        // Without storage the file page shows "Continue processing" instead of starting on its own.
      }
      void refresh();
      notice.success(INTERVIEW.saved);
      router.push(`/experience/${sourceId}`);
    }
    onView(result.value);
  };

  const card = (note: NoteDraft) => {
    const id = `note-${note.answer_id}`;
    const requirement = view.requirements.find((item) => item.requirement_id === note.requirement_id);
    const exchange = view.exchanges.find((item) => item.question_id === note.answer_id);
    const problem = checked ? noteProblem(note) : null;
    const unclear = stillUnclear(note);
    return (
      <li key={note.answer_id} data-note={note.answer_id} className="rounded-panel border border-hairline bg-card p-4">
        <p className="text-body-sm wrap-anywhere text-ink-secondary">
          {INTERVIEW.about}: {requirement?.text}
        </p>
        {note.included ? (
          <>
            <textarea
              id={id}
              aria-label={`${INTERVIEW.noteLabel}: ${requirement?.text ?? ""}`}
              aria-invalid={problem ? true : undefined}
              aria-describedby={[problem && `${id}-problem`, unclear && `${id}-unclear`].filter(Boolean).join(" ") || undefined}
              rows={Math.min(12, Math.max(3, Math.ceil(note.text.length / 90) + note.text.split("\n").length - 1))}
              value={note.text}
              disabled={saving}
              onChange={(event) => change(note.answer_id, { text: event.target.value })}
              className={`mt-2 resize-y p-3 text-body-md ${FIELD}`}
            />
            {unclear && (
              <div id={`${id}-unclear`} className="mt-2 flex items-start gap-2 rounded-control border border-amber-border bg-amber-wash p-3 text-body-md text-ink">
                <WarningIcon size={16} className="mt-0.5 shrink-0 text-amber-text" />
                <span className="min-w-0 wrap-anywhere">
                  {INTERVIEW.unclear}
                  {exchange?.question && (
                    <span className="block text-ink-secondary">
                      {INTERVIEW.asked} {exchange.question}
                    </span>
                  )}
                </span>
              </div>
            )}
            <div className="mt-3 flex flex-wrap items-end gap-3">
              <label className="min-w-0 flex-1 basis-56 text-body-sm text-ink-secondary">
                {INTERVIEW.contextLabel}
                <select
                  id={`${id}-context`}
                  value={note.choice}
                  disabled={saving}
                  onChange={(event) => {
                    change(note.answer_id, { choice: event.target.value });
                    // The note moves to its new group; the focus goes with it.
                    requestAnimationFrame(() => document.getElementById(`${id}-context`)?.focus());
                  }}
                  className={`mt-1 block min-h-9 px-2 text-body-md ${FIELD}`}
                >
                  <option value="none">{INTERVIEW.contextNone}</option>
                  {payload.experiences.map((experience) => (
                    <option key={experience.experience_id} value={`exp:${experience.experience_id}`}>
                      {experienceName(experience)}
                    </option>
                  ))}
                  <option value="name">{INTERVIEW.contextOther}</option>
                </select>
              </label>
              {note.choice === "name" && (
                <label className="min-w-0 flex-1 basis-56 text-body-sm text-ink-secondary">
                  {INTERVIEW.nameLabel}
                  <input
                    type="text"
                    maxLength={200}
                    value={note.name}
                    disabled={saving}
                    onChange={(event) => change(note.answer_id, { name: event.target.value })}
                    className={`mt-1 block min-h-9 px-2 text-body-md ${FIELD}`}
                  />
                </label>
              )}
              <Button disabled={saving} onClick={() => change(note.answer_id, { included: false, left_out_because: null })}>
                {INTERVIEW.leaveOut}
              </Button>
            </div>
            {problem && (
              <p id={`${id}-problem`} className="mt-2 text-body-md text-red">
                {problem}
              </p>
            )}
          </>
        ) : (
          <div className="mt-2 flex flex-wrap items-start gap-3">
            <div className="min-w-0 flex-1 basis-56">
              <p className="text-body-md wrap-anywhere whitespace-pre-wrap text-ink-secondary">{note.text}</p>
              <p className="mt-1 text-body-sm text-ink-secondary">{INTERVIEW.leftOut[note.left_out_because ?? "you"]}</p>
            </div>
            <Button disabled={saving} onClick={() => change(note.answer_id, { included: true })}>
              {INTERVIEW.restore}
            </Button>
          </div>
        )}
      </li>
    );
  };

  return (
    <div className="space-y-6">
      <header>
        <h2 id="interview-state" tabIndex={-1} className="font-heading text-headline-lg text-ink focus:outline-none">
          {INTERVIEW.notesTitle}
        </h2>
        <p className="mt-1 max-w-prose text-body-md text-ink-secondary">{INTERVIEW.notesBody}</p>
      </header>

      {noteGroups(notes, payload.experiences, { name: INTERVIEW.otherGroup, none: INTERVIEW.noGroup }).map((group) => (
        <section key={group.key} aria-label={group.title}>
          <h3 className="mb-2 font-heading text-title-sm wrap-anywhere text-ink">{group.title}</h3>
          <ul className="space-y-3">{group.notes.map(card)}</ul>
        </section>
      ))}

      <Outcomes view={view} />

      <LeaveWarning active={edited} title={INTERVIEW.leaveNotesTitle} body={INTERVIEW.leaveNotesBody} leave={INTERVIEW.leave} />

      <Card className="p-5">
        <p className="max-w-prose text-body-md text-ink-secondary">{INTERVIEW.saveNext}</p>
        {checked && problems.length > 0 && (
          <p role="alert" className="mt-3 text-body-md text-red">
            {INTERVIEW.fixFirst}
          </p>
        )}
        {error && (
          <p role="alert" className="mt-3 text-body-md text-red">
            {error}
          </p>
        )}
        <Button variant="primary" className="mt-4" busy={saving} onClick={() => void save()}>
          {saving ? INTERVIEW.saving : included > 0 ? INTERVIEW.save : INTERVIEW.saveNothing}
        </Button>
      </Card>
    </div>
  );
}
