"use client";

import { useEffect, useId, useRef, useState } from "react";
import { SpinnerIcon, WarningIcon } from "@/app/components/icons";
import { useNotice } from "@/app/components/NoticeProvider";
import { Button, Disclosure } from "@/app/experience/_components/ui";
import { TAILORING } from "@/app/lib/experience/workspace/copy";
import type { JdFitResponse } from "@/app/lib/jdFit/contracts";
import type { LeftOutBullet, ReadyBullet, TailorResponse } from "@/app/lib/resumeTailor/contracts";
import { LEFT_OUT_TEXT, allBulletsText, canTailor, groupBullets, requestTailoring, requirementsById, tailoringAnnouncement, tailoringAvailable } from "@/app/lib/resumeTailor/ui";
import { Citation } from "./FitReport";

/** Copies text. A failure is said beside the button, a success as a notice. */
function CopyButton({ text, label, name, done }: { text: string; label: string; name?: string; done: string }) {
  const notice = useNotice();
  const [failed, setFailed] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setFailed(false);
      notice.success(done);
    } catch {
      setFailed(true);
    }
  };
  return (
    <span className="inline-flex flex-wrap items-center gap-2 print:hidden">
      <Button variant="ghost" className="min-h-8 px-2 py-1" aria-label={name} onClick={() => void copy()}>
        {label}
      </Button>
      {failed && (
        <span role="alert" className="text-body-sm text-red">
          {TAILORING.copyFailed}
        </span>
      )}
    </span>
  );
}

function Bullet({ bullet, report, checkId }: { bullet: ReadyBullet; report: JdFitResponse; checkId: string | null }) {
  const from = checkId ? { checkId, requirementId: bullet.requirement_ids[0] } : null;
  return (
    <li className="break-inside-avoid py-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <p data-bullet className="min-w-0 max-w-prose text-body-lg wrap-anywhere text-ink">
          {bullet.text}
        </p>
        <span className="shrink-0 max-sm:-ml-4">
          <CopyButton text={bullet.text} label={TAILORING.copy} name={TAILORING.copyBullet(bullet.text)} done={TAILORING.copied} />
        </span>
      </div>
      <p className="mt-1 text-body-sm wrap-anywhere text-ink-secondary">
        {TAILORING.answers} {requirementsById(report, bullet.requirement_ids).map(({ text }) => text).join(" · ")}
      </p>
      <Disclosure title={TAILORING.sources(bullet.citations.length)} className="mt-3 print:hidden">
        <div className="space-y-2 wrap-anywhere">
          {bullet.citations.map((citation) => (
            <Citation key={`${citation.source_id}:${citation.source_span.block_id}:${citation.source_span.start}`} citation={citation} from={from} />
          ))}
        </div>
      </Disclosure>
    </li>
  );
}

function LeftOut({ bullets }: { bullets: readonly LeftOutBullet[] }) {
  return (
    <Disclosure title={TAILORING.leftOut(bullets.length)} className="mt-4 print:hidden">
      <p className="text-body-md text-ink-secondary">{TAILORING.leftOutNote}</p>
      <ul className="mt-2 divide-y divide-hairline">
        {bullets.map((bullet) => (
          <li key={bullet.bullet_id} className="py-3 wrap-anywhere">
            <p className="text-body-md text-ink-secondary italic">{bullet.text}</p>
            <p className="mt-1 text-body-md font-semibold text-ink">{LEFT_OUT_TEXT[bullet.reason]}</p>
            {bullet.objections.length > 0 && (
              <ul className="mt-1 list-disc space-y-1 pl-5 text-body-sm text-ink-secondary">
                {bullet.objections.map(({ words, note }, index) => (
                  <li key={index}>
                    “{words}”: {note}
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </Disclosure>
  );
}

function Bullets({ result, report, checkId }: { result: TailorResponse; report: JdFitResponse; checkId: string | null }) {
  const uncovered = requirementsById(report, result.uncovered_requirement_ids);
  if (result.status === "nothing_to_tailor") return <p className="mt-3 max-w-prose text-body-md text-ink-secondary">{TAILORING.nothing}</p>;
  return (
    <>
      {result.bullets.length === 0 ? (
        <p className="mt-3 text-body-md text-ink">{TAILORING.noneReady}</p>
      ) : (
        <p className="mt-1 max-w-prose text-body-md text-ink-secondary print:hidden">
          {TAILORING.readFirst} {TAILORING.keptNote}
        </p>
      )}
      {result.completion === "partial" && <p className="mt-2 text-body-md text-ink-secondary print:hidden">{TAILORING.partial}</p>}
      {result.stale_reference_count > 0 && <p className="mt-2 max-w-prose text-body-md text-ink-secondary print:hidden">{TAILORING.stale(result.stale_reference_count)}</p>}
      {groupBullets(result.bullets).map((group) => (
        <div key={group.key} className="mt-4">
          <h4 className="text-body-md font-semibold wrap-anywhere text-ink">{group.title}</h4>
          <ul className="mt-1 divide-y divide-hairline border-y border-hairline">
            {group.bullets.map((bullet) => (
              <Bullet key={bullet.bullet_id} bullet={bullet} report={report} checkId={checkId} />
            ))}
          </ul>
        </div>
      ))}
      {uncovered.length > 0 && (
        <div className="mt-4 print:hidden">
          <h4 className="text-body-md font-semibold text-ink">{TAILORING.uncoveredTitle}</h4>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-body-md wrap-anywhere text-ink-secondary">
            {uncovered.map(({ requirement_id, text }) => (
              <li key={requirement_id}>{text}</li>
            ))}
          </ul>
        </div>
      )}
      {result.left_out.length > 0 && <LeftOut bullets={result.left_out} />}
    </>
  );
}

/**
 * Resume bullets drafted from this report. Nothing is sent until the user asks, and leaving the report stops a run.
 * The result belongs to the panel, which keeps it with the recent check.
 */
export default function ResumeBullets({
  report,
  checkId,
  saved,
  onDrafted,
  onAnnounce,
}: {
  report: JdFitResponse;
  checkId: string | null;
  saved: TailorResponse | null;
  onDrafted: (result: TailorResponse) => void;
  onAnnounce: (message: string) => void;
}) {
  const [available, setAvailable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<{ message: string; retryable: boolean } | null>(null);
  const run = useRef<AbortController | null>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const draftRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  // Set when a control that had the focus is about to go away.
  const focusNext = useRef<"cancel" | "heading" | "draft" | null>(null);
  const id = useId();
  const offered = canTailor(report);

  useEffect(() => {
    if (!offered) return;
    let current = true;
    void tailoringAvailable().then((enabled) => current && setAvailable(enabled));
    return () => {
      current = false;
    };
  }, [offered]);

  useEffect(() => () => run.current?.abort(), []);

  useEffect(() => {
    const target = { cancel: cancelRef, heading: headingRef, draft: draftRef }[focusNext.current ?? "cancel"].current;
    if (focusNext.current) target?.focus();
    focusNext.current = null;
  }, [busy]);

  if (!offered || !available) return null;

  /** Someone reading the report meanwhile keeps their place. */
  const focusIsHere = () => Boolean(sectionRef.current?.contains(document.activeElement)) || document.activeElement === document.body;

  const draft = async () => {
    if (run.current) return;
    const controller = new AbortController();
    run.current = controller;
    focusNext.current = "cancel";
    setBusy(true);
    setFailure(null);
    onAnnounce(TAILORING.drafting);
    try {
      const result = await requestTailoring(report, controller.signal);
      if (focusIsHere()) focusNext.current = result.ok ? "heading" : "draft";
      if (result.ok) {
        onDrafted(result.value);
        onAnnounce(tailoringAnnouncement(result.value));
      } else {
        // The alert says what happened, so the status line stays silent.
        setFailure(result);
        onAnnounce("");
      }
    } catch {
      // Stopped by Cancel, which has already tidied up, or by leaving the page, which Next.js may keep and show again.
      if (run.current !== controller) return;
      focusNext.current = null;
    }
    run.current = null;
    setBusy(false);
  };

  const cancel = () => {
    run.current?.abort();
    run.current = null;
    focusNext.current = "draft";
    setBusy(false);
    onAnnounce(TAILORING.cancelled);
  };

  const ready = saved?.bullets ?? [];
  return (
    <section
      ref={sectionRef}
      aria-labelledby={`${id}-title`}
      aria-busy={busy}
      data-resume-bullets
      className={`rounded-panel border border-hairline bg-card p-5 ${ready.length === 0 ? "print:hidden" : ""}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 id={`${id}-title`} ref={headingRef} tabIndex={-1} className="scroll-mt-20 font-heading text-title-sm text-ink focus:outline-none">
          {TAILORING.title}
        </h3>
        {!busy && ready.length > 0 && <CopyButton text={allBulletsText(ready)} label={TAILORING.copyAll} done={TAILORING.copiedAll(ready.length)} />}
      </div>
      {busy ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <p className="flex min-w-0 items-start gap-2 text-body-md text-ink">
            <SpinnerIcon size={16} className="mt-1 shrink-0" />
            <span>
              {TAILORING.drafting}
              <span className="block text-body-sm text-ink-secondary">{TAILORING.usualWait}</span>
            </span>
          </p>
          <Button ref={cancelRef} onClick={cancel}>
            {TAILORING.cancel}
          </Button>
        </div>
      ) : (
        !saved && !failure && <p className="mt-1 max-w-prose text-body-md text-ink-secondary">{TAILORING.offerBody}</p>
      )}
      {failure && (
        <div role="alert" className="mt-3 rounded-control border border-red-border bg-red-wash p-3 text-body-md print:hidden">
          <p className="flex items-start gap-2 font-semibold text-ink">
            <WarningIcon size={16} className="mt-1 shrink-0 text-red" />
            {saved ? TAILORING.keptTitle : TAILORING.failedTitle}
          </p>
          <p className="mt-1 wrap-anywhere text-ink-secondary">{failure.message}</p>
        </div>
      )}
      {saved && <Bullets result={saved} report={report} checkId={checkId} />}
      {!busy && (!failure || failure.retryable) && (
        <Button ref={draftRef} className="mt-4 print:hidden" onClick={() => void draft()}>
          {failure ? TAILORING.retry : saved ? TAILORING.again : TAILORING.draft}
        </Button>
      )}
    </section>
  );
}
