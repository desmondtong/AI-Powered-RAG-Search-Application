"use client";

import { useRouter } from "next/navigation";
import { use, useEffect, useId, useRef, useState } from "react";
import { Button } from "@/app/experience/_components/ui";
import { INTERVIEW } from "@/app/lib/experience/workspace/copy";
import type { InterviewView } from "@/app/lib/gapInterview/contracts";
import type { InterviewOffer } from "@/app/lib/gapInterview/offer";
import { requestInterviews } from "@/app/lib/gapInterview/ui";
import type { JdFitResponse } from "@/app/lib/jdFit/contracts";
import { browserStorage, linkInterview } from "@/app/lib/jdFit/recentChecks";
import { FIT_LABEL_DISPLAY, importanceLabel, interviewChoices, interviewStartRequest } from "@/app/lib/jdFit/ui";

function newReference(checkId: string | null) {
  return `fit-check:${checkId ?? "none"}:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

/** The offer under a report's summary, and the choice of requirements it opens. Shows nothing when there is nothing to ask. */
export default function InterviewStart({
  offer,
  report,
  checkId,
  title,
}: {
  offer: Promise<InterviewOffer | null>;
  report: JdFitResponse;
  checkId: string | null;
  title: string;
}) {
  const settings = use(offer);
  const max = settings?.maxRequirements ?? null;
  const choices = interviewChoices(report, max);
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(() => new Set(choices?.filter((choice) => choice.selected).map((choice) => choice.requirement.requirement_id)));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Kept while the same choice is retried, so a start whose response was lost is not started twice.
  const reference = useRef<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const openRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  const id = useId();

  useEffect(() => {
    if (open) headingRef.current?.focus();
    else if (wasOpen.current) openRef.current?.focus();
    wasOpen.current = open;
  }, [open]);

  if (!choices || max === null) return null;

  const toggle = (requirementId: string) => {
    reference.current = null;
    setSelected((current) => {
      const next = new Set(current);
      if (!next.delete(requirementId)) next.add(requirementId);
      return next;
    });
  };

  const start = async () => {
    reference.current ??= newReference(checkId);
    setBusy(true);
    setError(null);
    const chosen = choices.filter((choice) => selected.has(choice.requirement.requirement_id));
    const result = await requestInterviews<InterviewView>("", "interview", interviewStartRequest(reference.current, title, chosen));
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    reference.current = null;
    linkInterview(browserStorage(), checkId, result.value.interview_id);
    // Not through the open state, which would move focus back to the offer while the page changes.
    wasOpen.current = false;
    setOpen(false);
    router.push(`/interview/${result.value.interview_id}`);
  };

  return (
    <section aria-labelledby={`${id}-title`} className="rounded-panel border border-hairline bg-card p-5 print:hidden">
      {!open ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1 basis-72">
            <h3 id={`${id}-title`} className="font-heading text-title-sm text-ink">
              {INTERVIEW.offerTitle}
            </h3>
            <p className="mt-1 max-w-prose text-body-md text-ink-secondary">{INTERVIEW.offerBody}</p>
          </div>
          <Button ref={openRef} onClick={() => setOpen(true)}>
            {INTERVIEW.offerAction}
          </Button>
        </div>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void start();
          }}
        >
          <h3 id={`${id}-title`} ref={headingRef} tabIndex={-1} className="font-heading text-title-sm text-ink focus:outline-none">
            {INTERVIEW.chooseTitle}
          </h3>
          <p id={`${id}-count`} aria-live="polite" className="mt-1 text-body-md text-ink-secondary">
            {INTERVIEW.chosen(selected.size, max)}
          </p>
          <fieldset aria-labelledby={`${id}-title`} aria-describedby={`${id}-count`} disabled={busy} className="mt-3">
            <ul className="divide-y divide-hairline border-y border-hairline">
              {choices.map(({ requirement, fit }) => {
                const checked = selected.has(requirement.requirement_id);
                return (
                  <li key={requirement.requirement_id}>
                    <label className="flex cursor-pointer items-start gap-3 py-3 has-disabled:cursor-not-allowed">
                      <input
                        type="checkbox"
                        className="mt-1 size-4 shrink-0 accent-cobalt"
                        checked={checked}
                        disabled={!checked && selected.size >= max}
                        onChange={() => toggle(requirement.requirement_id)}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block text-body-md wrap-anywhere text-ink">{requirement.text}</span>
                        <span className="block text-body-sm text-ink-secondary">
                          {importanceLabel(requirement.importance)} · {FIT_LABEL_DISPLAY[fit].text}
                        </span>
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </fieldset>
          <p className="mt-3 max-w-prose text-body-sm text-ink-secondary">{INTERVIEW.chooseNote}</p>
          {error && (
            <p role="alert" className="mt-3 text-body-md text-red">
              {error}
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button type="submit" variant="primary" busy={busy} disabled={selected.size === 0}>
              {busy ? INTERVIEW.starting : INTERVIEW.start}
            </Button>
            <Button onClick={() => setOpen(false)} disabled={busy}>
              {INTERVIEW.cancel}
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
