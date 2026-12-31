"use client";

import { Popover } from "@base-ui/react/popover";
import Link from "next/link";
import { Suspense, useEffect, useRef, useState } from "react";
import { BoltIcon, ClockIcon, CloseIcon, EditIcon, ErrorIcon, RefreshIcon, UploadIcon } from "@/app/components/icons";
import { useNotice } from "@/app/components/NoticeProvider";
import { useWorkspaceSummary } from "@/app/components/WorkspaceSummaryProvider";
import ConfirmInline from "@/app/experience/_components/ConfirmInline";
import { ButtonLink, Button } from "@/app/experience/_components/ui";
import { FIT_CHECK, HOW_IT_WORKS, INTERVIEW, NOTICES, formatRelativeTime, formatTimestamp } from "@/app/lib/experience/workspace/copy";
import type { InterviewOffer } from "@/app/lib/gapInterview/offer";
import {
  addRecentCheck,
  browserStorage,
  checkTitle,
  clearRecentChecks,
  findCheckOfInterview,
  readRecentChecks,
  removeRecentCheck,
  restoreRecentCheck,
  saveTailoring,
  type RecentCheck,
} from "@/app/lib/jdFit/recentChecks";
import {
  JD_FIT_ENDPOINT,
  buildJdFitRequestBody,
  failureMessage,
  interpretJdFitResponse,
  isReportStale,
  isShortJd,
  networkErrorState,
  searchScope,
  type JdFitViewState,
} from "@/app/lib/jdFit/ui";
import type { TailorResponse } from "@/app/lib/resumeTailor/contracts";
import FitReport, { FitReportSkeleton } from "./FitReport";
import InterviewList from "./InterviewList";
import InterviewStart from "./InterviewStart";
import ResumeBullets from "./ResumeBullets";
import { useReportDetails } from "./useReportDetails";

/** Shown, with the input disabled, only when the source list loaded and no file is indexed. */
function FitEmptyState() {
  return (
    <section aria-labelledby="fit-empty-title" className="rounded-panel border border-hairline bg-card p-6">
      <span aria-hidden className="grid size-11 place-items-center rounded-panel bg-evidence-wash text-cobalt">
        <UploadIcon size={22} />
      </span>
      <h2 id="fit-empty-title" className="mt-3 font-heading text-headline-md text-ink">
        {FIT_CHECK.emptyTitle}
      </h2>
      <p className="mt-1 max-w-2xl text-body-md text-ink-secondary">{FIT_CHECK.emptyBody}</p>
      <ol className="mt-4 grid gap-2 sm:grid-cols-2">
        {HOW_IT_WORKS.map((stage, index) => (
          <li key={stage.name} className="text-body-sm text-ink-secondary">
            <span className="font-semibold text-ink">
              {index + 1} · {stage.name}.
            </span>{" "}
            {stage.description}
          </li>
        ))}
      </ol>
      <ButtonLink href="/experience" variant="primary" className="mt-5">
        <UploadIcon size={16} />
        {FIT_CHECK.emptyAction}
      </ButtonLink>
    </section>
  );
}

/**
 * "Recent (N)" beside New check (F6): the last few checks in this browser. Open one, remove one (with an Undo
 * notice), or clear them all after an in-place confirmation. Nothing here calls the server.
 */
function RecentMenu({
  checks,
  currentId,
  onOpen,
  onRemove,
  onClear,
}: {
  checks: readonly RecentCheck[];
  currentId: string | null;
  onOpen: (check: RecentCheck) => void;
  onRemove: (check: RecentCheck, index: number) => void;
  onClear: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  if (checks.length === 0) return null;
  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setConfirmClear(false);
      }}
    >
      <Popover.Trigger render={<Button variant="secondary" className="min-h-9 px-3 py-1.5" />}>
        <ClockIcon size={16} />
        {FIT_CHECK.recent(checks.length)}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="bottom" align="end" sideOffset={6} collisionPadding={16} className="z-40">
          <Popover.Popup
            aria-labelledby="recent-checks-title"
            className="max-h-[min(28rem,var(--available-height))] w-[min(24rem,calc(100vw-2rem))] overflow-y-auto rounded-panel border border-hairline bg-raised p-3 shadow-raised outline-none"
          >
            <div className="flex items-baseline justify-between gap-2 px-1">
              <Popover.Title id="recent-checks-title" className="font-heading text-title-sm text-ink">
                {FIT_CHECK.recentTitle}
              </Popover.Title>
              <span className="text-body-sm text-ink-secondary">{FIT_CHECK.recentNote}</span>
            </div>
            <ul className="mt-2 divide-y divide-hairline">
              {checks.map((check, index) => (
                <li key={check.id} className="flex items-center gap-1 py-1">
                  <button
                    type="button"
                    aria-current={check.id === currentId ? "true" : undefined}
                    onClick={() => {
                      setOpen(false);
                      onOpen(check);
                    }}
                    className="min-w-0 flex-1 rounded-control px-2 py-1.5 text-left hover:bg-subtle aria-[current=true]:bg-evidence-wash"
                  >
                    <span className="block truncate text-body-md font-semibold text-ink">{check.title}</span>
                    {/* ink-secondary keeps 4.5:1 on the selected entry's wash in both themes (F33). */}
                    <span className="block text-body-sm text-ink-secondary" title={formatTimestamp(check.createdAt)}>
                      {formatRelativeTime(check.createdAt)}
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label={`${FIT_CHECK.recentRemove}: ${check.title}`}
                    onClick={() => onRemove(check, index)}
                    className="relative hit-44 grid size-8 shrink-0 place-items-center rounded-control text-ink-secondary hover:bg-subtle hover:text-ink"
                  >
                    <CloseIcon size={14} />
                  </button>
                </li>
              ))}
            </ul>
            <div className="mt-2 border-t border-hairline pt-2">
              {confirmClear ? (
                <ConfirmInline
                  title={FIT_CHECK.recentClearConfirm(checks.length)}
                  body={FIT_CHECK.recentClearBody}
                  confirmLabel={FIT_CHECK.recentClear}
                  cancelLabel={FIT_CHECK.cancel}
                  onConfirm={() => {
                    setConfirmClear(false);
                    setOpen(false);
                    onClear();
                  }}
                  onCancel={() => setConfirmClear(false)}
                />
              ) : (
                <Button variant="ghost" className="min-h-8 w-full justify-start px-2 py-1" onClick={() => setConfirmClear(true)}>
                  {FIT_CHECK.recentClear}
                </Button>
              )}
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** Runs after the next paint, once the report has rendered. */
function afterRender(callback: () => void) {
  requestAnimationFrame(() => requestAnimationFrame(callback));
}

function newCheckId() {
  try {
    return crypto.randomUUID();
  } catch {
    return `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  }
}

/**
 * The JD card and every report state. It sends exactly one `POST /api/jd-fit` with `{ jdText }` per evaluation and
 * reads the indexed-file count from the shared workspace summary. Finished reports are kept in this browser, so a
 * reload or "Back to report" restores one without calling the server again. Once a report is shown the JD card
 * collapses to its first line with Edit, and the report heading takes focus (F5).
 */
export default function JdFitPanel({ offer }: { offer: Promise<InterviewOffer | null> }) {
  const { indexedCount, sources, status: summaryStatus } = useWorkspaceSummary();
  const [showDetails] = useReportDetails();
  const notice = useNotice();
  const [jdText, setJdText] = useState("");
  const [view, setView] = useState<JdFitViewState>({ kind: "idle" });
  const [run, setRun] = useState<{ filesSearched: number | null; elapsedMs: number | null }>({ filesSearched: null, elapsedMs: null });
  const [current, setCurrent] = useState<{ id: string | null; jdText: string | null; tailoring?: TailorResponse }>({ id: null, jdText: null });
  const [recent, setRecent] = useState<RecentCheck[]>([]);
  const [collapsed, setCollapsed] = useState(false);
  // The short-description note (F7): set instead of sending when the text looks like a title.
  const [shortNote, setShortNote] = useState(false);
  // After "Evaluate again" on an interview: says that the job description is filled in, or that it is gone.
  const [againNote, setAgainNote] = useState<string | null>(null);
  // One short status line for assistive technology: evaluation progress, the result, then filter changes.
  const [announcement, setAnnouncement] = useState("");
  const inFlight = useRef<AbortController | null>(null);
  const before = useRef<JdFitViewState>({ kind: "idle" });
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const loading = view.kind === "loading";
  const empty = indexedCount === 0;
  const stale = view.kind === "report" && isReportStale(jdText, current.jdText);
  const showingReport = view.kind === "report";
  // What Fit Check searches (F6); omitted while the list loads or when it failed.
  const scope = searchScope(
    summaryStatus === "ready" && indexedCount !== null ? { indexed: indexedCount, waiting: sources.length - indexedCount } : null,
  );
  if (shortNote && !isShortJd(jdText)) setShortNote(false);

  const focusReport = () =>
    afterRender(() => {
      const heading = document.getElementById("report-title");
      if (!heading) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      heading.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      heading.focus({ preventScroll: true });
    });

  const open = (check: RecentCheck, focus = true) => {
    setJdText(check.jdText);
    setView({ kind: "report", report: check.report });
    setRun({ filesSearched: check.filesSearched ?? null, elapsedMs: check.elapsedMs ?? null });
    setCurrent({ id: check.id, jdText: check.jdText, tailoring: check.tailoring });
    setCollapsed(true);
    setAgainNote(null);
    if (focus) focusReport();
  };

  /** So that a reload does not go back to the check or interview this page was opened for. */
  const dropQuery = () => {
    const query = new URLSearchParams(window.location.search);
    if (query.has("check") || query.has("again")) window.history.replaceState(null, "", window.location.pathname);
  };

  /** New check (F7): clear the box and the shown report, keep recent checks, focus the box. No request. */
  const newCheck = ({ keepQuery = false } = {}) => {
    setAgainNote(null);
    setJdText("");
    setView({ kind: "idle" });
    setCurrent({ id: null, jdText: null });
    setRun({ filesSearched: null, elapsedMs: null });
    setCollapsed(false);
    setShortNote(false);
    if (!keepQuery) dropQuery();
    afterRender(() => textareaRef.current?.focus());
  };

  // Restore the check named in `?check=`, or the newest one, from this browser's storage. Never fetches. The query is
  // read here rather than on the server so the page stays prerendered.
  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const initialCheckId = query.get("check");
    const stored = readRecentChecks(browserStorage());
    // eslint-disable-next-line react-hooks/set-state-in-effect -- storage is only readable after hydration
    setRecent(stored);
    const again = query.get("again");
    if (again) {
      const check = findCheckOfInterview(browserStorage(), again);
      newCheck({ keepQuery: true });
      setJdText(check?.jdText ?? "");
      setAgainNote(check ? INTERVIEW.againFilled : INTERVIEW.againGone);
      return;
    }
    const restore = stored.find((check) => check.id === initialCheckId) ?? stored[0];
    if (restore) open(restore, Boolean(initialCheckId));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once, after hydration
  }, []);

  const evaluate = async ({ confirmedShort = false } = {}) => {
    if (!jdText.trim() || inFlight.current || empty) return;
    if (!confirmedShort && isShortJd(jdText)) {
      setShortNote(true);
      return;
    }
    setShortNote(false);
    const controller = new AbortController();
    inFlight.current = controller;
    before.current = view;
    const filesSearched = indexedCount;
    const started = performance.now();
    const sentJd = jdText;
    setView({ kind: "loading" });
    setAnnouncement("Evaluating fit.");
    try {
      const res = await fetch(JD_FIT_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: buildJdFitRequestBody(jdText),
        signal: controller.signal,
      });
      let body: unknown = null;
      try {
        body = await res.json();
      } catch {
        body = null;
      }
      if (controller.signal.aborted) return;
      const elapsedMs = performance.now() - started;
      setRun({ filesSearched, elapsedMs });
      const next = interpretJdFitResponse(res.status, body);
      setView(next);
      if (next.kind === "report") {
        const check: RecentCheck = {
          id: newCheckId(),
          createdAt: new Date().toISOString(),
          title: checkTitle(sentJd),
          jdText: sentJd,
          report: next.report,
          filesSearched,
          elapsedMs,
        };
        setRecent(addRecentCheck(browserStorage(), check));
        setCurrent({ id: check.id, jdText: sentJd });
        setCollapsed(true);
        setAgainNote(null);
        dropQuery();
        focusReport();
      }
      setAnnouncement(
        next.kind !== "report"
          ? ""
          : next.report.status === "no_evidence"
            ? "No approved evidence available."
            : `Fit report ready · ${next.report.requirements.length} requirements.`,
      );
    } catch {
      if (controller.signal.aborted) return;
      setView(networkErrorState());
      setAnnouncement("");
    } finally {
      if (inFlight.current === controller) inFlight.current = null;
    }
  };

  /** Cancel (F11): abort the request, keep the JD, and bring back whatever was shown before, without an error. */
  const cancel = () => {
    inFlight.current?.abort();
    inFlight.current = null;
    setView(before.current.kind === "loading" ? { kind: "idle" } : before.current);
    setAnnouncement("Evaluation cancelled.");
    textareaRef.current?.focus();
  };

  const edit = () => {
    setCollapsed(false);
    afterRender(() => textareaRef.current?.focus());
  };

  const removeCheck = (check: RecentCheck, index: number) => {
    setRecent(removeRecentCheck(browserStorage(), check.id));
    notice.success(FIT_CHECK.recentRemoved, {
      action: { label: NOTICES.undo, onClick: () => setRecent(restoreRecentCheck(browserStorage(), check, index)) },
    });
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      void evaluate();
    }
  };

  const cardCollapsed = collapsed && showingReport && !loading;

  return (
    <div className="space-y-6">
      {empty && <FitEmptyState />}

      <section aria-labelledby="jd-card-title" className="rounded-panel border border-hairline bg-card p-5 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label id="jd-card-title" htmlFor="jd-text" className="block font-heading text-title-sm text-ink">
            Job description
          </label>
          <div className="flex flex-wrap items-center gap-2">
            {(showingReport || jdText.length > 0) && (
              <Button variant="secondary" className="min-h-9 px-3 py-1.5" onClick={() => newCheck()} disabled={loading}>
                {FIT_CHECK.newCheck}
              </Button>
            )}
            <RecentMenu
              checks={recent}
              currentId={showingReport ? current.id : null}
              onOpen={(check) => open(check)}
              onRemove={removeCheck}
              onClear={() => setRecent(clearRecentChecks(browserStorage()))}
            />
          </div>
        </div>
        {againNote && (
          <p role="status" className="mt-2 rounded-control border border-evidence-border bg-evidence-wash p-3 text-body-md text-ink">
            {againNote}
          </p>
        )}
        {cardCollapsed ? (
          <div className="mt-2 flex items-center gap-3">
            <p className="min-w-0 flex-1 truncate text-body-md text-ink-secondary">{checkTitle(jdText)}</p>
            <Button variant="ghost" className="min-h-8 shrink-0 px-2 py-1" onClick={edit} aria-label={`${FIT_CHECK.edit} job description`}>
              <EditIcon size={14} />
              {FIT_CHECK.edit}
            </Button>
          </div>
        ) : (
          <>
            <textarea
              id="jd-text"
              ref={textareaRef}
              className="mt-2 w-full resize-y rounded-control border border-hairline-strong bg-card p-3 text-body-lg text-ink placeholder:text-ink-muted focus:border-cobalt focus:outline-none disabled:bg-disabled-bg disabled:text-disabled-text"
              placeholder="Paste the full job description here…"
              value={jdText}
              onChange={(event) => setJdText(event.target.value)}
              onKeyDown={handleKeyDown}
              rows={8}
              disabled={empty}
            />
            {scope && (
              <p data-search-scope className="mt-2 text-body-sm text-ink-secondary">
                {scope.searches}
                {scope.waiting && (
                  <>
                    {" · "}
                    <Link href="/experience" className="font-semibold text-cobalt hover:text-cobalt-hover hover:underline">
                      {scope.waiting}
                    </Link>
                  </>
                )}
              </p>
            )}
            {shortNote ? (
              <div className="mt-3">
                <ConfirmInline
                  tone="caution"
                  title={FIT_CHECK.shortTitle}
                  body={FIT_CHECK.shortBody}
                  confirmLabel={FIT_CHECK.evaluateAnyway}
                  cancelLabel={FIT_CHECK.keepEditing}
                  onConfirm={() => void evaluate({ confirmedShort: true })}
                  onCancel={() => {
                    setShortNote(false);
                    textareaRef.current?.focus();
                  }}
                />
              </div>
            ) : (
              <div className="mt-3 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-body-sm text-ink-secondary">
                  {jdText.length.toLocaleString("en-US")} characters
                  {/* Keyboard shortcut only where there is a keyboard. */}
                  <span className="pointer-coarse:hidden"> · Cmd/Ctrl + Enter</span>
                </span>
                {/* The only primary on the page while a report is stale (F28). */}
                <Button variant="primary" onClick={() => void evaluate()} busy={loading} disabled={empty || !jdText.trim()}>
                  {stale ? <RefreshIcon size={16} /> : <BoltIcon size={16} />}
                  {loading ? FIT_CHECK.evaluating : stale ? FIT_CHECK.evaluateAgain : FIT_CHECK.evaluate}
                </Button>
              </div>
            )}
          </>
        )}
      </section>

      <Suspense fallback={null}>
        <InterviewList offer={offer} />
      </Suspense>

      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>

      <div className="space-y-6">
        {loading && <FitReportSkeleton onCancel={cancel} />}

        {view.kind === "error" && (
          <section role="alert" className="rounded-panel border border-red-border bg-red-wash p-5">
            <h2 className="flex items-center gap-2 font-heading text-title-sm text-ink">
              <ErrorIcon size={18} className="text-red" />
              Evaluation failed
            </h2>
            <p className="mt-1 text-body-md text-ink-secondary">{failureMessage(view.code, view.message)}</p>
            <p className="mt-1 text-body-md text-ink-secondary">{FIT_CHECK.stillHere}</p>
            {view.retryable && (
              <Button className="mt-3" onClick={() => void evaluate()}>
                Try again
              </Button>
            )}
          </section>
        )}

        {view.kind === "report" && (
          <FitReport
            key={current.id ?? "report"}
            report={view.report}
            checkId={current.id}
            title={current.jdText ? checkTitle(current.jdText) : null}
            filesSearched={run.filesSearched}
            elapsedMs={run.elapsedMs}
            stale={stale}
            showDetails={showDetails}
            onAnnounce={setAnnouncement}
            interview={
              stale ? null : (
                <Suspense fallback={null}>
                  <InterviewStart offer={offer} report={view.report} checkId={current.id} title={checkTitle(current.jdText ?? "")} />
                </Suspense>
              )
            }
            bullets={
              stale ? null : (
                <ResumeBullets
                  report={view.report}
                  checkId={current.id}
                  saved={current.tailoring ?? null}
                  onDrafted={(tailoring) => {
                    setCurrent((shown) => ({ ...shown, tailoring }));
                    setRecent(saveTailoring(browserStorage(), current.id, tailoring));
                  }}
                  onAnnounce={setAnnouncement}
                />
              )
            }
          />
        )}
      </div>
    </div>
  );
}
