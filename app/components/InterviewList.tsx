"use client";

import { use, useCallback, useEffect, useRef, useState } from "react";
import { useNotice } from "@/app/components/NoticeProvider";
import ConfirmInline from "@/app/experience/_components/ConfirmInline";
import { Button, ButtonLink } from "@/app/experience/_components/ui";
import { INTERVIEW, formatRelativeTime, formatTimestamp } from "@/app/lib/experience/workspace/copy";
import type { InterviewView } from "@/app/lib/gapInterview/contracts";
import type { InterviewOffer } from "@/app/lib/gapInterview/offer";
import { INTERVIEWS_ENDPOINT, interviewsToList, requestInterviews } from "@/app/lib/gapInterview/ui";

/**
 * Interviews that still need something, on Fit Check. Also shown while interviews are switched off, because saving the
 * notes and deleting still work then; only a failure to load stays silent.
 */
export default function InterviewList({ offer }: { offer: Promise<InterviewOffer | null> }) {
  const enabled = use(offer) !== null;
  const notice = useNotice();
  const [views, setViews] = useState<InterviewView[]>([]);
  const [failed, setFailed] = useState(false);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const load = useCallback(async () => {
    const result = await requestInterviews<InterviewView[]>("", "interviews");
    setFailed(!result.ok);
    if (result.ok) setViews(result.value);
  }, []);
  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  const remove = async (id: string) => {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`${INTERVIEWS_ENDPOINT}/${id}`, { method: "DELETE" });
      // Not found means it is already gone.
      if (!response.ok && response.status !== 404) throw new Error(String(response.status));
      setViews((current) => current.filter((view) => view.interview_id !== id));
      setConfirming(null);
      notice.success(INTERVIEW.deleted);
      headingRef.current?.focus();
    } catch {
      setError(INTERVIEW.deleteFailed);
    } finally {
      setBusy(false);
    }
  };

  const listed = interviewsToList(views);
  if (failed && enabled && listed.length === 0) {
    return (
      <p className="flex flex-wrap items-center gap-2 text-body-md text-ink-secondary print:hidden">
        {INTERVIEW.listFailed}
        <Button variant="ghost" className="min-h-8 px-2 py-1" onClick={() => void load()}>
          {INTERVIEW.retry}
        </Button>
      </p>
    );
  }
  if (listed.length === 0) return null;

  return (
    <section aria-labelledby="interviews-title" className="rounded-panel border border-hairline bg-card p-5 print:hidden">
      <h2 id="interviews-title" ref={headingRef} tabIndex={-1} className="font-heading text-title-sm text-ink focus:outline-none">
        {INTERVIEW.listTitle}
      </h2>
      <ul className="mt-2 divide-y divide-hairline">
        {listed.map(({ view, status, action, href }) => {
          const title = view.job_title || INTERVIEW.untitled;
          return (
            <li key={view.interview_id} className="py-3 last:pb-0">
              {confirming === view.interview_id ? (
                <ConfirmInline
                  title={INTERVIEW.deleteTitle}
                  body={INTERVIEW.deleteBody}
                  confirmLabel={INTERVIEW.delete}
                  cancelLabel={INTERVIEW.cancel}
                  busy={busy}
                  error={error}
                  onConfirm={() => void remove(view.interview_id)}
                  onCancel={() => {
                    setConfirming(null);
                    setError(null);
                  }}
                />
              ) : (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <div className="min-w-0 flex-1 basis-56">
                    <p className="truncate text-body-md font-semibold text-ink">{title}</p>
                    <p className="text-body-sm text-ink-secondary">
                      {status} · <span title={formatTimestamp(view.updated_at)}>{formatRelativeTime(view.updated_at)}</span>
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <ButtonLink href={href} aria-label={`${action}: ${title}`}>
                      {action}
                    </ButtonLink>
                    <Button variant="ghost" aria-label={`${INTERVIEW.delete}: ${title}`} onClick={() => setConfirming(view.interview_id)}>
                      {INTERVIEW.delete}
                    </Button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
