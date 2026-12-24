"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import LeaveWarning from "@/app/components/LeaveWarning";
import { ArrowIcon, SpinnerIcon } from "@/app/components/icons";
import ConfirmInline from "@/app/experience/_components/ConfirmInline";
import { usePolling } from "@/app/experience/_components/usePolling";
import { Button, ButtonLink, Card, Disclosure } from "@/app/experience/_components/ui";
import { INTERVIEW } from "@/app/lib/experience/workspace/copy";
import { GAP_INTERVIEW_MAX_ANSWER_CHARACTERS } from "@/app/lib/gapInterview/config";
import type { AnswerInterviewRequest, InterviewView } from "@/app/lib/gapInterview/contracts";
import { questionProgress, requestInterviews, tooLong } from "@/app/lib/gapInterview/ui";
import { importanceLabel } from "@/app/lib/jdFit/ui";
import NotesCheck from "./NotesCheck";
import Outcomes from "./Outcomes";

type Exchange = InterviewView["exchanges"][number];
type Action = AnswerInterviewRequest["action"];
type OtherAction = Exclude<Action, "answer">;

function ExchangeList({ exchanges, label }: { exchanges: readonly Exchange[]; label: string }) {
  return (
    <ol aria-label={label} className="space-y-4">
      {exchanges.map((exchange) => (
        <li key={exchange.question_id} className="space-y-2">
          <p className="max-w-prose text-body-md wrap-anywhere text-ink-secondary">{exchange.question}</p>
          <p className="ml-4 max-w-prose rounded-panel border border-evidence-border bg-evidence-wash px-4 py-3 text-body-md wrap-anywhere whitespace-pre-wrap text-ink">
            {exchange.action === "answer" ? exchange.text : INTERVIEW.replies[exchange.action]}
          </p>
        </li>
      ))}
    </ol>
  );
}

function Message({ title, body, children }: { title: string; body: string; children?: React.ReactNode }) {
  return (
    <Card className="p-6">
      <h2 id="interview-state" tabIndex={-1} className="font-heading text-headline-md text-ink focus:outline-none">
        {title}
      </h2>
      <p className="mt-1 max-w-prose text-body-md text-ink-secondary">{body}</p>
      {children}
    </Card>
  );
}

/**
 * One interview, from its waiting question to the notes check and what follows. The server holds the interview, so a
 * reload continues at the same question; only text that has not been sent lives here.
 */
export default function InterviewClient({ interviewId }: { interviewId: string }) {
  const [view, setView] = useState<InterviewView | null>(null);
  const [missing, setMissing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState<AnswerInterviewRequest | null>(null);
  const [failure, setFailure] = useState<{ message: string; action: Action } | null>(null);
  const [moved, setMoved] = useState(false);
  const [dropping, setDropping] = useState<OtherAction | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const answerRef = useRef<HTMLTextAreaElement>(null);
  const busy = useRef(false);
  const shown = useRef<string | null>(null);

  /** Shows the interview as the server has it. What is new since the last look is announced once and takes focus. */
  const apply = useCallback((next: InterviewView) => {
    setView(next);
    setLoadError(null);
    const now = `${next.stage}:${next.pending?.type === "question" ? next.pending.id : ""}`;
    const before = shown.current;
    shown.current = now;
    if (before === null || before === now) return;
    const progress = questionProgress(next);
    // A heading that takes focus is read out by that, so only a question needs the live region.
    setAnnouncement(progress && next.pending?.type === "question" ? `${progress.label}. ${next.pending.payload.text}` : "");
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (progress) answerRef.current?.focus();
        else document.getElementById("interview-state")?.focus();
      }),
    );
  }, []);

  const load = useCallback(async () => {
    const result = await requestInterviews<InterviewView>(`/${encodeURIComponent(interviewId)}`, "interview");
    // An answer sent meanwhile brings a newer state.
    if (busy.current) return;
    if (result.ok) apply(result.value);
    else if (result.status === 404) setMissing(true);
    else setLoadError(result.message);
  }, [interviewId, apply]);
  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  // Without a waiting question the server is still working on an answer: one sent from another tab, or before a reload.
  usePolling(view?.stage === "asking" && view.pending === null && sending === null, load);

  const send = async (action: Action) => {
    if (busy.current || view?.pending?.type !== "question") return;
    const question_id = view.pending.id;
    const reply: AnswerInterviewRequest = action === "answer" ? { question_id, action, text: draft.trim() } : { question_id, action };
    busy.current = true;
    setSending(reply);
    setFailure(null);
    setMoved(false);
    setDropping(null);
    setAnnouncement(INTERVIEW.waiting);
    const result = await requestInterviews<InterviewView>(`/${encodeURIComponent(interviewId)}/answers`, "interview", reply);
    busy.current = false;
    setSending(null);
    if (result.ok) {
      setDraft("");
      apply(result.value);
      return;
    }
    setAnnouncement("");
    if (result.status === 404) setMissing(true);
    else if (result.status === 409) {
      // Someone else moved the interview on. Show where it is, and keep what was typed.
      setMoved(true);
      await load();
    } else {
      setFailure({ message: result.message, action });
      // Sending disabled the control that had the focus.
      requestAnimationFrame(() => answerRef.current?.focus());
    }
  };

  const choose = (action: OtherAction) => {
    if (draft.trim()) setDropping(action);
    else void send(action);
  };

  if (missing) {
    return (
      <Message title={INTERVIEW.notFoundTitle} body={INTERVIEW.notFoundBody}>
        <ButtonLink href="/" className="mt-4">
          {INTERVIEW.toFitCheck}
        </ButtonLink>
      </Message>
    );
  }
  if (!view) {
    return loadError ? (
      <div role="alert" className="flex flex-wrap items-center gap-3 rounded-panel border border-red-border bg-red-wash p-4 text-body-md text-ink">
        {loadError}
        <Button onClick={() => void load()}>{INTERVIEW.retry}</Button>
      </div>
    ) : (
      <div aria-hidden className="h-64 animate-pulse rounded-panel border border-hairline bg-card motion-reduce:animate-none" />
    );
  }

  const heading = view.job_title && <p className="-mt-4 mb-4 text-body-lg wrap-anywhere text-ink-secondary">{view.job_title}</p>;

  if (view.stage !== "asking") {
    return (
      <>
        {heading}
        {view.stage === "checking_notes" && view.pending?.type === "notes" ? (
          <NotesCheck view={view} questionId={view.pending.id} payload={view.pending.payload} onView={apply} onMissing={() => setMissing(true)} onReload={load} />
        ) : view.stage === "awaiting_review" ? (
          <Message title={INTERVIEW.reviewTitle} body={INTERVIEW.reviewBody}>
            <ButtonLink href={`/experience/${view.notes_source_id}`} variant="primary" className="mt-4">
              {INTERVIEW.openNotes}
              <ArrowIcon size={16} />
            </ButtonLink>
            <Outcomes view={view} className="mt-6" />
          </Message>
        ) : view.stage === "finished" ? (
          <Message title={INTERVIEW.finishedTitle} body={view.notes_source_id ? INTERVIEW.finishedWithNotes : INTERVIEW.finishedWithout}>
            {view.notes_source_id ? (
              // Fit Check looks for the job description in this browser, and says so when it is gone.
              <ButtonLink href={`/?again=${encodeURIComponent(interviewId)}`} variant="primary" className="mt-4">
                {INTERVIEW.again}
              </ButtonLink>
            ) : (
              <ButtonLink href="/" className="mt-4">
                {INTERVIEW.toFitCheck}
              </ButtonLink>
            )}
            <Outcomes view={view} className="mt-6" />
          </Message>
        ) : view.stage === "failed" ? (
          <Message title={INTERVIEW.failedTitle} body={INTERVIEW.failedBody}>
            <ButtonLink href="/" className="mt-4">
              {INTERVIEW.toFitCheck}
            </ButtonLink>
          </Message>
        ) : (
          // The notes are being saved, from another tab or before a reload.
          <SavingElsewhere onPoll={load} />
        )}
      </>
    );
  }

  const progress = questionProgress(view);
  const question = view.pending?.type === "question" ? view.pending : null;
  const requirementId = question?.payload.requirement_id ?? view.exchanges.at(-1)?.requirement_id;
  const requirement = view.requirements.find((item) => item.requirement_id === requirementId);
  const earlier = view.exchanges.filter((exchange) => exchange.requirement_id !== requirementId);
  const here = view.exchanges.filter((exchange) => exchange.requirement_id === requirementId);
  // The reply on its way already belongs to the exchange, and the next question takes its place.
  const current: Exchange[] =
    sending && question
      ? [...here, { question_id: question.id, requirement_id: question.payload.requirement_id, question: question.payload.text, action: sending.action, text: "text" in sending ? sending.text : null }]
      : here;
  const waiting = sending !== null || question === null;
  const overLimit = draft.trim().length > GAP_INTERVIEW_MAX_ANSWER_CHARACTERS;

  return (
    <div>
      {heading}
      <p className="mb-5 max-w-prose text-body-md text-ink-secondary">{INTERVIEW.ownWords}</p>

      <div className="space-y-4">
        {earlier.length > 0 && (
          <Disclosure title={INTERVIEW.earlier(earlier.length)} className="bg-card">
            <ExchangeList exchanges={earlier} label={INTERVIEW.earlier(earlier.length)} />
          </Disclosure>
        )}

        <Card className="p-5 sm:p-6" aria-labelledby="interview-requirement">
          {requirement && (
            <header>
              <p className="text-body-sm text-ink-secondary">
                {progress && <span className="font-semibold text-ink">{progress.label}</span>}
                {progress && " · "}
                {importanceLabel(requirement.importance)}
              </p>
              <h2 id="interview-requirement" className="mt-1 max-w-prose font-heading text-headline-md wrap-anywhere text-ink">
                {requirement.text}
              </h2>
            </header>
          )}

          {current.length > 0 && (
            <div className="mt-5">
              <ExchangeList exchanges={current} label={INTERVIEW.exchange} />
            </div>
          )}

          {waiting ? (
            <p className="mt-5 flex items-center gap-2 text-body-lg text-ink-secondary">
              <SpinnerIcon size={16} />
              {INTERVIEW.waiting}
            </p>
          ) : (
            <p data-question className="mt-5 max-w-prose text-body-lg font-semibold wrap-anywhere text-ink">
              {question.payload.text}
            </p>
          )}

          {moved && !waiting && (
            <p role="status" className="mt-4 max-w-prose rounded-control border border-amber-border bg-amber-wash p-3 text-body-md text-ink">
              {INTERVIEW.alreadyAnswered}
              {draft.trim() && ` ${INTERVIEW.textKept}`}
            </p>
          )}

          <form
            className="mt-4"
            aria-busy={waiting}
            onSubmit={(event) => {
              event.preventDefault();
              if (draft.trim() && !overLimit) void send("answer");
            }}
          >
            <label htmlFor="interview-answer" className="text-body-md font-semibold text-ink">
              {INTERVIEW.answerLabel}
            </label>
            <textarea
              id="interview-answer"
              ref={answerRef}
              rows={5}
              // While it is sent, the text shows in the exchange; if that fails, it is back here.
              value={sending ? "" : draft}
              disabled={waiting}
              aria-invalid={overLimit || undefined}
              aria-describedby={overLimit ? "interview-answer-problem" : undefined}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) event.currentTarget.form?.requestSubmit();
              }}
              className="mt-1 w-full resize-y rounded-control border border-hairline-strong bg-card p-3 text-body-lg text-ink focus:border-cobalt focus:outline-none disabled:bg-disabled-bg disabled:text-disabled-text"
            />
            {overLimit && (
              <p id="interview-answer-problem" className="mt-1 text-body-md text-red">
                {tooLong(draft.trim())}
              </p>
            )}

            {failure && !sending && (
              <div role="alert" className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-panel border border-red-border bg-red-wash p-4 text-body-md text-ink">
                <span className="min-w-0 flex-1 basis-56">
                  {failure.message} {draft.trim() && INTERVIEW.sendFailed}
                </span>
                <Button onClick={() => void send(failure.action)}>{INTERVIEW.retry}</Button>
              </div>
            )}

            {dropping ? (
              <div className="mt-4">
                <ConfirmInline
                  tone="caution"
                  title={INTERVIEW.dropTitle}
                  body={INTERVIEW.dropBody}
                  confirmLabel={INTERVIEW.drop}
                  cancelLabel={INTERVIEW.keepWriting}
                  onConfirm={() => void send(dropping)}
                  onCancel={() => {
                    setDropping(null);
                    answerRef.current?.focus();
                  }}
                />
              </div>
            ) : (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Button type="submit" variant="primary" busy={sending?.action === "answer"} disabled={waiting || !draft.trim() || overLimit}>
                  {INTERVIEW.send}
                </Button>
                <Button onClick={() => choose("no_experience")} busy={sending?.action === "no_experience"} disabled={waiting}>
                  {INTERVIEW.noExperience}
                </Button>
                <Button onClick={() => choose("skip")} busy={sending?.action === "skip"} disabled={waiting}>
                  {INTERVIEW.skip}
                </Button>
                <Button variant="ghost" className="sm:ml-auto" onClick={() => choose("finish")} busy={sending?.action === "finish"} disabled={waiting}>
                  {INTERVIEW.finish}
                </Button>
              </div>
            )}
          </form>
        </Card>

        <LeaveWarning active={draft.trim() !== ""} title={INTERVIEW.leaveTitle} body={INTERVIEW.leaveBody} leave={INTERVIEW.leave} />
        {loadError && (
          <p role="alert" className="text-body-md text-red">
            {loadError}
          </p>
        )}
      </div>

      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}

function SavingElsewhere({ onPoll }: { onPoll: () => Promise<void> }) {
  usePolling(true, onPoll);
  return (
    <p className="flex items-center gap-2 text-body-lg text-ink-secondary">
      <SpinnerIcon size={16} />
      {INTERVIEW.saving}
    </p>
  );
}
