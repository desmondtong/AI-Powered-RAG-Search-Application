"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowIcon, CheckIcon, LinkIcon, WarningIcon } from "@/app/components/icons";
import { useNotice } from "@/app/components/NoticeProvider";
import { Button, Disclosure } from "@/app/experience/_components/ui";
import type { JdFitAssessment, JdFitCitation, JdFitFitLabel, JdFitGap, JdFitRequirement, JdFitResponse } from "@/app/lib/jdFit/contracts";
import {
  FIT_GROUP_ORDER,
  FIT_LABEL_DISPLAY,
  citationCaption,
  citationHref,
  EVALUATION_STAGES,
  countByFit,
  evaluationStage,
  filterAnnouncement,
  filterGroups,
  groupAssessmentsByFit,
  orderedGaps,
  reportHeaderLine,
  reportSummaryText,
  requirementBreakdown,
  verdictSentence,
  type FitCounts,
} from "@/app/lib/jdFit/ui";
import { FIT_CHECK } from "@/app/lib/experience/workspace/copy";

export function FitBadge({ fit }: { fit: JdFitAssessment["fit"] }) {
  const display = FIT_LABEL_DISPLAY[fit];
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-label-md ${display.className}`}>{display.text}</span>;
}

function ImportancePill({ importance }: { importance: JdFitRequirement["importance"] }) {
  return (
    <span className="inline-flex items-center rounded-full border border-hairline px-2 py-0.5 text-label-md text-ink-secondary">
      {importance === "required" ? "Required" : "Preferred"}
    </span>
  );
}

/** Bar and legend swatches: a ramp from solid to outline, each with a 3:1 edge against the ground (F10, globals.css). */
const SEGMENT_CLASS: Record<JdFitFitLabel, string> = {
  strong: "bg-fit-strong",
  partial: "border border-fit-partial-border bg-fit-partial-wash",
  weak: "border border-fit-weak-border bg-fit-weak-wash",
  missing: "border border-fit-none-border bg-card",
};

export function requirementAnchorId(requirementId: string) {
  return `requirement-${requirementId}`;
}

function Citation({ citation, from }: { citation: JdFitCitation; from: { checkId: string; requirementId: string } | null }) {
  return (
    <figure className="rounded-control border border-evidence-border bg-evidence-wash p-3">
      <blockquote className="text-body-md whitespace-pre-wrap text-evidence-text">“{citation.quote}”</blockquote>
      <figcaption className="mt-2 flex flex-wrap items-center justify-between gap-2 text-body-sm text-ink-secondary">
        <span className="min-w-0 break-words">{citationCaption(citation)}</span>
        <Link href={citationHref(citation, from)} className="inline-flex shrink-0 items-center gap-1 font-semibold text-cobalt-on-wash hover:underline print:hidden">
          <LinkIcon size={14} />
          Open in source
        </Link>
      </figcaption>
    </figure>
  );
}

/** Requirement, importance, the quotes that prove it, then the reasoning. The group heading carries the fit. */
function RequirementCard({
  assessment,
  requirement,
  checkId,
}: {
  assessment: JdFitAssessment;
  requirement: JdFitRequirement | undefined;
  checkId: string | null;
}) {
  const from = checkId ? { checkId, requirementId: assessment.requirement_id } : null;
  return (
    <li
      id={requirementAnchorId(assessment.requirement_id)}
      tabIndex={-1}
      className="scroll-mt-28 rounded-panel border border-hairline bg-card p-4 break-inside-avoid focus:outline-2 focus:outline-cobalt"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="min-w-0 font-heading text-title-sm text-ink text-pretty">{requirement?.text ?? assessment.requirement_id}</p>
        {requirement && <ImportancePill importance={requirement.importance} />}
      </div>
      {assessment.citations.length > 0 && (
        <div className="mt-3 space-y-2">
          {assessment.citations.map((citation) => (
            <Citation key={`${citation.evidence_handle}:${citation.source_span.block_id}:${citation.source_span.start}`} citation={citation} from={from} />
          ))}
        </div>
      )}
      <p className="mt-3 text-body-md text-ink-secondary">{assessment.rationale}</p>
      {assessment.downgraded && (
        <p className="mt-2 flex items-start gap-1.5 text-body-sm text-amber-text">
          <WarningIcon size={14} className="mt-0.5 shrink-0" />
          A claim without valid evidence was removed from this assessment.
        </p>
      )}
    </li>
  );
}

function BarRow({ label, counts, stale }: { label: string; counts: FitCounts; stale: boolean }) {
  const total = FIT_GROUP_ORDER.reduce((sum, fit) => sum + counts[fit], 0);
  if (total === 0) return null;
  const summary = FIT_GROUP_ORDER.filter((fit) => counts[fit] > 0)
    .map((fit) => `${counts[fit]} ${FIT_LABEL_DISPLAY[fit].text}`)
    .join(", ");
  return (
    <div className="grid grid-cols-[5.5rem_1fr] items-center gap-3">
      <span className="text-label-md text-ink-secondary">
        {label} <span className="tabular-nums text-ink-muted">{total}</span>
      </span>
      <div role="img" aria-label={`${label}: ${summary}`} className={`flex h-3 gap-0.5 overflow-hidden rounded-full ${stale ? "grayscale" : ""}`}>
        {FIT_GROUP_ORDER.filter((fit) => counts[fit] > 0).map((fit) => (
          <span key={fit} className={`h-full min-w-2 first:rounded-l-full last:rounded-r-full ${SEGMENT_CLASS[fit]}`} style={{ flexGrow: counts[fit] }} />
        ))}
      </div>
    </div>
  );
}

/**
 * Two stacked rows, Required and Preferred, segmented Strong → Not in your files yet. The legend under them is the
 * filter: one pressed button at a time, arrow keys move between them.
 */
function RequirementBar({
  report,
  filter,
  stale,
  onChoose,
}: {
  report: JdFitResponse;
  filter: JdFitFitLabel | null;
  stale: boolean;
  onChoose: (fit: JdFitFitLabel | null) => void;
}) {
  const breakdown = requirementBreakdown(report);
  const counts = countByFit(report);
  const legend = useRef<Array<HTMLButtonElement | null>>([]);
  const onKeyDown = (event: React.KeyboardEvent, index: number) => {
    const step = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    legend.current[(index + step + FIT_GROUP_ORDER.length) % FIT_GROUP_ORDER.length]?.focus();
  };
  return (
    <div data-stale={stale ? "true" : undefined} className="mt-4 space-y-2">
      <BarRow label="Required" counts={breakdown.required} stale={stale} />
      <BarRow label="Preferred" counts={breakdown.preferred} stale={stale} />
      <div role="group" aria-label="Filter requirements by fit" className="grid gap-x-3 gap-y-2 pt-2 sm:grid-cols-2 lg:grid-cols-4 print:hidden">
        {FIT_GROUP_ORDER.map((fit, index) => (
          <div key={fit} className="min-w-0">
            <button
              ref={(element) => {
                legend.current[index] = element;
              }}
              type="button"
              aria-pressed={filter === fit}
              aria-describedby={`fit-definition-${fit}`}
              onClick={() => onChoose(filter === fit ? null : fit)}
              onKeyDown={(event) => onKeyDown(event, index)}
              className={`relative hit-44 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-label-md transition-colors motion-reduce:transition-none ${
                filter === fit ? "border-cobalt bg-evidence-wash text-ink" : "border-hairline bg-card text-ink-secondary hover:text-ink"
              }`}
            >
              <span aria-hidden className={`size-2.5 rounded-full ${SEGMENT_CLASS[fit]}`} />
              {FIT_LABEL_DISPLAY[fit].text}
              <span className="tabular-nums text-ink-muted">{counts[fit]}</span>
            </button>
            {/* One-line definitions under the buttons on wide screens; phones get them in "What these mean" (F24). */}
            <p id={`fit-definition-${fit}`} className="mt-1 hidden px-1 text-body-sm text-ink-secondary text-pretty sm:block">
              {FIT_LABEL_DISPLAY[fit].definition}
            </p>
          </div>
        ))}
      </div>
      <div className="sm:hidden print:hidden">
        <Disclosure title={FIT_CHECK.meaningsTitle} className="bg-card">
          <dl className="space-y-2 text-body-sm">
            {FIT_GROUP_ORDER.map((fit) => (
              <div key={fit}>
                <dt className="font-semibold text-ink">{FIT_LABEL_DISPLAY[fit].text}</dt>
                <dd className="text-ink-secondary">{FIT_LABEL_DISPLAY[fit].definition}</dd>
              </div>
            ))}
          </dl>
        </Disclosure>
      </div>
    </div>
  );
}

/**
 * Weak and missing requirements once, required first, each a link to its card; the advice on closing a gap is said
 * once, after the list (F9).
 */
function GapsSection({ gaps }: { gaps: readonly JdFitGap[] }) {
  if (gaps.length === 0) return null;
  const go = (event: React.MouseEvent, requirementId: string) => {
    const card = document.getElementById(requirementAnchorId(requirementId));
    if (!card) return;
    event.preventDefault();
    card.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    card.focus({ preventScroll: true });
  };
  return (
    <section aria-labelledby="fit-gaps-title" className="rounded-panel border border-hairline bg-card p-5 break-inside-avoid">
      <h3 id="fit-gaps-title" className="font-heading text-title-md text-ink">
        Gaps <span className="tabular-nums text-ink-muted">{gaps.length}</span>
      </h3>
      <ol className="mt-2 divide-y divide-hairline">
        {orderedGaps(gaps).map((gap) => (
          <li key={gap.requirement_id} className="flex flex-wrap items-center gap-2 py-2.5">
            <a
              href={`#${requirementAnchorId(gap.requirement_id)}`}
              onClick={(event) => go(event, gap.requirement_id)}
              className="min-w-0 font-semibold text-cobalt text-pretty hover:underline"
            >
              {gap.text}
            </a>
            <ImportancePill importance={gap.importance} />
            <FitBadge fit={gap.fit} />
          </li>
        ))}
      </ol>
      <p className="mt-3 border-t border-hairline pt-3 text-body-md text-ink-secondary text-pretty">{FIT_CHECK.gapsNote}</p>
    </section>
  );
}

function ReportDetails({ report }: { report: JdFitResponse }) {
  const { diagnostics } = report;
  return (
    <Disclosure title={FIT_CHECK.diagnosticsSummary} className="bg-card">
      <dl className="grid grid-cols-1 gap-x-6 gap-y-1 text-body-sm text-ink-secondary sm:grid-cols-2">
        <dt className="text-ink-muted">Model</dt>
        <dd className="break-words">{diagnostics.model}</dd>
        <dt className="text-ink-muted">Prompt versions</dt>
        <dd className="break-words">
          {diagnostics.requirement_prompt_version}, {diagnostics.report_prompt_version}
        </dd>
        <dt className="text-ink-muted">Validation version</dt>
        <dd>{diagnostics.validation_version}</dd>
        <dt className="text-ink-muted">Requirements</dt>
        <dd>{diagnostics.requirement_count}</dd>
        <dt className="text-ink-muted">Evidence retrieved / used</dt>
        <dd>
          {diagnostics.retrieval.retrieved_count} / {diagnostics.retrieval.context_evidence_count}
        </dd>
        <dt className="text-ink-muted">Context trimmed</dt>
        <dd>{diagnostics.retrieval.context_truncated ? `yes (${diagnostics.retrieval.trimmed_evidence_count})` : "no"}</dd>
        <dt className="text-ink-muted">Claims adjusted</dt>
        <dd>{diagnostics.validation.downgraded_claim_count}</dd>
      </dl>
    </Disclosure>
  );
}

/**
 * The wait (F11): typical stages advanced on elapsed time, labelled as the usual duration rather than live progress,
 * placeholders in the report's own layout at a contrast that reads on the card, and Cancel.
 */
export function FitReportSkeleton({ onCancel }: { onCancel?: () => void }) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const started = performance.now();
    const timer = window.setInterval(() => setElapsed(performance.now() - started), 500);
    return () => window.clearInterval(timer);
  }, []);
  const stage = evaluationStage(elapsed);
  const bar = "animate-pulse rounded-full bg-hairline motion-reduce:animate-none";
  return (
    <section aria-labelledby="evaluating-title" className="space-y-5 rounded-panel border border-hairline bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="evaluating-title" className="font-heading text-title-md text-ink">
            {FIT_CHECK.evaluating}
          </h2>
          <p className="text-body-sm text-ink-secondary">{FIT_CHECK.usualWait}</p>
        </div>
        {onCancel && (
          <Button variant="secondary" onClick={onCancel}>
            {FIT_CHECK.cancel}
          </Button>
        )}
      </div>
      <ol className="space-y-1.5" aria-label="Typical stages">
        {EVALUATION_STAGES.map((label, index) => (
          <li
            key={label}
            aria-current={index === stage ? "step" : undefined}
            className={`flex items-center gap-2 text-body-md ${index === stage ? "font-semibold text-ink" : index < stage ? "text-ink-secondary" : "text-ink-muted"}`}
          >
            <span aria-hidden className="grid size-5 place-items-center">
              {index < stage ? (
                <CheckIcon size={14} className="text-green" />
              ) : (
                <span className={`size-2 rounded-full ${index === stage ? "bg-cobalt" : "border border-fit-none-border"}`} />
              )}
            </span>
            {label}
          </li>
        ))}
      </ol>
      <div aria-hidden className="space-y-3">
        <div className={`h-5 w-2/3 ${bar}`} />
        <div className={`h-3 w-full ${bar}`} />
        <div className={`h-3 w-3/5 ${bar}`} />
      </div>
      <div aria-hidden className="space-y-3">
        {[0, 1].map((row) => (
          <div key={row} className="rounded-panel border border-hairline p-4">
            <div className={`h-4 w-3/4 ${bar}`} />
            <div className="mt-3 h-12 w-full animate-pulse rounded-control bg-hairline motion-reduce:animate-none" />
          </div>
        ))}
      </div>
    </section>
  );
}

/**
 * Verdict sentence, the requirement bar whose legend filters the cards, requirement cards grouped Strong → Not in
 * your files yet under sticky headings, then gaps and the collapsed report details. Filter changes are reported
 * through `onAnnounce`, so the panel's one status line reads them out instead of the whole card list.
 */
export default function FitReport({
  report,
  checkId = null,
  title = null,
  filesSearched,
  elapsedMs,
  stale = false,
  showDetails = false,
  onAnnounce,
}: {
  report: JdFitResponse;
  checkId?: string | null;
  /** The JD's first line, for the copied summary. */
  title?: string | null;
  filesSearched: number | null;
  elapsedMs: number | null;
  /** The JD in the box differs from this report's: show the banner and desaturate the bar (F7, F21). */
  stale?: boolean;
  showDetails?: boolean;
  onAnnounce?: (message: string) => void;
}) {
  const notice = useNotice();
  const [filter, setFilter] = useState<JdFitFitLabel | null>(null);
  const [copyFailed, setCopyFailed] = useState(false);
  const copySummary = async () => {
    try {
      await navigator.clipboard.writeText(reportSummaryText(report, title));
      setCopyFailed(false);
      notice.success(FIT_CHECK.copied);
    } catch {
      // A failure stays inline beside the button, never as a notice.
      setCopyFailed(true);
    }
  };
  const counts = countByFit(report);
  const shown = filterGroups(groupAssessmentsByFit(report), filter).filter((group) => filter !== null || group.items.length > 0);

  const choose = (next: JdFitFitLabel | null) => {
    setFilter(next);
    onAnnounce?.(filterAnnouncement(next, next === null ? report.assessments.length : counts[next]));
  };

  return (
    <div className="space-y-5">
      {report.status === "no_evidence" && (
        <section role="note" className="rounded-panel border border-amber-border bg-amber-wash p-5">
          <h2 className="font-heading text-title-sm text-ink">No approved evidence available</h2>
          <p className="mt-1 text-body-md text-ink-secondary">
            None of your indexed experience matched, or nothing is indexed yet. Upload, review, approve and index a file on the{" "}
            <Link href="/experience" className="font-semibold text-cobalt hover:underline">
              Experience page
            </Link>
            .
          </p>
        </section>
      )}

      <section aria-labelledby="report-title">
        {stale && (
          <p role="status" className="mb-3 flex items-start gap-2 rounded-panel border border-hairline-strong bg-subtle p-3 text-body-md text-ink print:hidden">
            <WarningIcon size={16} className="mt-0.5 shrink-0 text-ink-secondary" />
            {FIT_CHECK.staleNote}
          </p>
        )}
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="report-title" tabIndex={-1} className="scroll-mt-20 font-heading text-headline-lg text-ink focus:outline-none">
            Fit report
          </h2>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className="text-body-sm text-ink-secondary">{reportHeaderLine(report.requirements.length, filesSearched, elapsedMs)}</p>
            <span className="flex gap-1 print:hidden">
              <Button variant="ghost" className="min-h-8 px-2 py-1" onClick={() => void copySummary()}>
                {FIT_CHECK.copySummary}
              </Button>
              <Button variant="ghost" className="min-h-8 px-2 py-1" onClick={() => window.print()}>
                {FIT_CHECK.print}
              </Button>
            </span>
          </div>
        </div>
        {copyFailed && (
          <p role="alert" className="mt-1 text-right text-body-sm text-red print:hidden">
            {FIT_CHECK.copyFailed}
          </p>
        )}
        <p className="mt-2 max-w-3xl text-body-lg text-ink text-pretty">{verdictSentence(report)}</p>
        <RequirementBar report={report} filter={filter} stale={stale} onChoose={choose} />
      </section>

      {shown.map((group) =>
        group.items.length === 0 ? (
          <div key={group.fit} className="flex flex-wrap items-center gap-3 rounded-panel border border-hairline bg-card p-4">
            <p className="text-body-md text-ink-secondary">No requirements are {FIT_LABEL_DISPLAY[group.fit].text}.</p>
            <Button variant="ghost" className="print:hidden" onClick={() => choose(null)}>
              Show all
            </Button>
          </div>
        ) : (
          <section key={group.fit} aria-labelledby={`fit-group-${group.fit}`}>
            <h3
              id={`fit-group-${group.fit}`}
              className="sticky top-14 z-10 -mx-1 mb-2 flex items-center gap-2 bg-ground px-1 py-2 text-label-caps uppercase text-ink-muted"
            >
              <FitBadge fit={group.fit} /> {group.items.length}
            </h3>
            <ol className="space-y-3">
              {group.items.map(({ assessment, requirement }) => (
                <RequirementCard key={assessment.requirement_id} assessment={assessment} requirement={requirement} checkId={checkId} />
              ))}
            </ol>
          </section>
        ),
      )}

      {filter === null && <GapsSection gaps={report.gaps} />}

      {showDetails && (
        <div className="print:hidden">
          <ReportDetails report={report} />
        </div>
      )}

      {report.status === "no_evidence" && (
        <Link href="/experience" className="inline-flex items-center gap-1 text-body-md font-semibold text-cobalt hover:underline">
          Go to Experience <ArrowIcon size={14} />
        </Link>
      )}
    </div>
  );
}
