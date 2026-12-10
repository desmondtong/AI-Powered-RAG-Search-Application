"use client";

import { useEffect, useRef, useState } from "react";
import { BoltIcon, CloseIcon, ErrorIcon, RefreshIcon, UploadIcon } from "@/app/components/icons";
import { useWorkspaceSummary } from "@/app/components/WorkspaceSummaryProvider";
import { ButtonLink, Button } from "@/app/experience/_components/ui";
import { FIT_CHECK, HOW_IT_WORKS, formatTimestamp } from "@/app/lib/experience/workspace/copy";
import {
  addRecentCheck,
  browserStorage,
  checkTitle,
  clearRecentChecks,
  readRecentChecks,
  removeRecentCheck,
  type RecentCheck,
} from "@/app/lib/jdFit/recentChecks";
import {
  JD_FIT_ENDPOINT,
  buildJdFitRequestBody,
  interpretJdFitResponse,
  isReportStale,
  networkErrorState,
  type JdFitViewState,
} from "@/app/lib/jdFit/ui";
import FitReport, { FitReportSkeleton } from "./FitReport";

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

/** The last few checks in this browser: open one, remove one, or clear them all. Nothing here calls the server. */
function RecentChecks({
  checks,
  currentId,
  onOpen,
  onRemove,
  onClear,
}: {
  checks: readonly RecentCheck[];
  currentId: string | null;
  onOpen: (check: RecentCheck) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
}) {
  if (checks.length === 0) return null;
  return (
    <section aria-labelledby="recent-checks-title" className="rounded-panel border border-hairline bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 id="recent-checks-title" className="text-label-caps uppercase text-ink-muted">
          {FIT_CHECK.recentTitle}
        </h2>
        <Button variant="ghost" className="min-h-8 px-2 py-1" onClick={onClear}>
          {FIT_CHECK.recentClear}
        </Button>
      </div>
      <p className="text-body-sm text-ink-muted">{FIT_CHECK.recentNote}</p>
      <ul className="mt-2 divide-y divide-hairline">
        {checks.map((check) => (
          <li key={check.id} className="flex items-center gap-2 py-1.5">
            <button
              type="button"
              aria-current={check.id === currentId ? "true" : undefined}
              onClick={() => onOpen(check)}
              className="min-w-0 flex-1 rounded-control px-2 py-1.5 text-left hover:bg-subtle aria-[current=true]:bg-evidence-wash"
            >
              <span className="block truncate text-body-md font-semibold text-ink">{check.title}</span>
              <span className="block text-body-sm text-ink-muted">{formatTimestamp(check.createdAt)}</span>
            </button>
            <button
              type="button"
              aria-label={`${FIT_CHECK.recentRemove}: ${check.title}`}
              onClick={() => onRemove(check.id)}
              className="relative hit-44 grid size-8 shrink-0 place-items-center rounded-control text-ink-muted hover:bg-subtle hover:text-ink"
            >
              <CloseIcon size={14} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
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
 * reload or "Back to report" restores one without calling the server again.
 */
export default function JdFitPanel() {
  const { indexedCount } = useWorkspaceSummary();
  const [jdText, setJdText] = useState("");
  const [view, setView] = useState<JdFitViewState>({ kind: "idle" });
  const [run, setRun] = useState<{ filesSearched: number | null; elapsedMs: number | null }>({ filesSearched: null, elapsedMs: null });
  const [current, setCurrent] = useState<{ id: string | null; jdText: string | null }>({ id: null, jdText: null });
  const [recent, setRecent] = useState<RecentCheck[]>([]);
  // One short status line for assistive technology: evaluation progress, the result, then filter changes.
  const [announcement, setAnnouncement] = useState("");
  const inFlight = useRef(false);
  const loading = view.kind === "loading";
  const empty = indexedCount === 0;
  const stale = view.kind === "report" && isReportStale(jdText, current.jdText);

  const open = (check: RecentCheck) => {
    setJdText(check.jdText);
    setView({ kind: "report", report: check.report });
    setRun({ filesSearched: check.filesSearched ?? null, elapsedMs: check.elapsedMs ?? null });
    setCurrent({ id: check.id, jdText: check.jdText });
  };

  // Restore the check named in `?check=`, or the newest one, from this browser's storage. Never fetches. The query is
  // read here rather than on the server so the page stays prerendered.
  useEffect(() => {
    const initialCheckId = new URLSearchParams(window.location.search).get("check");
    const stored = readRecentChecks(browserStorage());
    // eslint-disable-next-line react-hooks/set-state-in-effect -- storage is only readable after hydration
    setRecent(stored);
    const restore = stored.find((check) => check.id === initialCheckId) ?? stored[0];
    if (restore) open(restore);
  }, []);

  const evaluate = async () => {
    if (!jdText.trim() || inFlight.current || empty) return;
    inFlight.current = true;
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
      });
      let body: unknown = null;
      try {
        body = await res.json();
      } catch {
        body = null;
      }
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
      }
      setAnnouncement(next.kind === "report" ? `Fit report ready · ${next.report.requirements.length} requirements.` : "");
    } catch {
      setView(networkErrorState());
      setAnnouncement("");
    } finally {
      inFlight.current = false;
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      void evaluate();
    }
  };

  return (
    <div className="space-y-6">
      {empty && <FitEmptyState />}

      <section aria-labelledby="jd-card-title" className="rounded-panel border border-hairline bg-card p-5">
        <label id="jd-card-title" htmlFor="jd-text" className="block font-heading text-title-sm text-ink">
          Job description
        </label>
        <textarea
          id="jd-text"
          className="mt-2 w-full resize-y rounded-control border border-hairline-strong bg-card p-3 text-body-lg text-ink placeholder:text-ink-muted focus:border-cobalt focus:outline-none disabled:bg-disabled-bg disabled:text-disabled-text"
          placeholder="Paste the full job description here…"
          value={jdText}
          onChange={(event) => setJdText(event.target.value)}
          onKeyDown={handleKeyDown}
          rows={8}
          disabled={empty}
        />
        <div className="mt-3 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-body-sm text-ink-muted">
            {jdText.length.toLocaleString("en-US")} characters
            {/* Keyboard shortcut only where there is a keyboard. */}
            <span className="pointer-coarse:hidden"> · Cmd/Ctrl + Enter</span>
          </span>
          <Button variant="primary" onClick={() => void evaluate()} busy={loading} disabled={empty || !jdText.trim()}>
            <BoltIcon size={16} />
            {loading ? "Evaluating…" : "Evaluate fit"}
          </Button>
        </div>
      </section>

      <RecentChecks
        checks={recent}
        currentId={view.kind === "report" ? current.id : null}
        onOpen={open}
        onRemove={(id) => setRecent(removeRecentCheck(browserStorage(), id))}
        onClear={() => setRecent(clearRecentChecks(browserStorage()))}
      />

      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>

      <div className="space-y-6">
        {loading && (
          <FitReportSkeleton />
        )}

        {view.kind === "error" && (
          <section role="alert" className="rounded-panel border border-red-border bg-red-wash p-5">
            <h2 className="flex items-center gap-2 font-heading text-title-sm text-ink">
              <ErrorIcon size={18} className="text-red" />
              Evaluation failed
            </h2>
            <p className="mt-1 text-body-md text-ink-secondary">{view.message}</p>
            {view.retryable && (
              <Button className="mt-3" onClick={() => void evaluate()}>
                Try again
              </Button>
            )}
          </section>
        )}

        {stale && (
          <section role="status" className="flex flex-wrap items-center gap-3 rounded-panel border border-amber-border bg-amber-wash p-4">
            <p className="min-w-0 flex-1 text-body-md text-ink">{FIT_CHECK.staleNote}</p>
            <Button variant="primary" onClick={() => void evaluate()} disabled={empty || !jdText.trim()}>
              <RefreshIcon size={16} />
              {FIT_CHECK.evaluateAgain}
            </Button>
          </section>
        )}

        {view.kind === "report" && (
          <div data-stale={stale ? "true" : undefined} className={`transition-opacity motion-reduce:transition-none ${stale ? "opacity-55" : ""}`}>
            <FitReport
              key={current.id ?? "report"}
              report={view.report}
              checkId={current.id}
              filesSearched={run.filesSearched}
              elapsedMs={run.elapsedMs}
              onAnnounce={setAnnouncement}
            />
          </div>
        )}
      </div>
    </div>
  );
}
