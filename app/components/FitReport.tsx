"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowIcon, LinkIcon, WarningIcon } from "@/app/components/icons";
import { Button, Disclosure } from "@/app/experience/_components/ui";
import type { JdFitAssessment, JdFitCitation, JdFitFitLabel, JdFitGap, JdFitRequirement, JdFitResponse } from "@/app/lib/jdFit/contracts";
import {
  FIT_GROUP_ORDER,
  FIT_LABEL_DISPLAY,
  citationCaption,
  citationHref,
  countByFit,
  filterAnnouncement,
  filterGroups,
  gapNextStep,
  groupAssessmentsByFit,
  orderedGaps,
  reportHeaderLine,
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

/** Solid fills for the bar and legend swatches; "Not in your files yet" is an outline on the ground colour (design D2). */
const SEGMENT_CLASS: Record<JdFitFitLabel, string> = {
  strong: "bg-fit-strong",
  partial: "bg-fit-partial",
  weak: "bg-fit-weak",
  missing: "border border-fit-none-border bg-ground",
};

function Citation({ citation, from }: { citation: JdFitCitation; from: { checkId: string; requirementId: string } | null }) {
  return (
    <figure className="rounded-control border border-evidence-border bg-evidence-wash p-3">
      <blockquote className="text-body-md whitespace-pre-wrap text-evidence-text">“{citation.quote}”</blockquote>
      <figcaption className="mt-2 flex flex-wrap items-center justify-between gap-2 text-body-sm text-ink-secondary">
        <span className="min-w-0 break-words">{citationCaption(citation)}</span>
        <Link href={citationHref(citation, from)} className="inline-flex shrink-0 items-center gap-1 font-semibold text-cobalt hover:underline">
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
    <li className="rounded-panel border border-hairline bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="min-w-0 font-heading text-title-sm text-ink">{requirement?.text ?? assessment.requirement_id}</p>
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
          Adjusted: a claim without valid evidence was removed.
        </p>
      )}
    </li>
  );
}

function BarRow({ label, counts }: { label: string; counts: FitCounts }) {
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
      <div role="img" aria-label={`${label}: ${summary}`} className="flex h-3 gap-0.5 overflow-hidden rounded-full">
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
  onChoose,
}: {
  report: JdFitResponse;
  filter: JdFitFitLabel | null;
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
    <div className="mt-4 space-y-2">
      <BarRow label="Required" counts={breakdown.required} />
      <BarRow label="Preferred" counts={breakdown.preferred} />
      <div role="group" aria-label="Filter requirements by fit" className="flex flex-wrap gap-2 pt-2">
        {FIT_GROUP_ORDER.map((fit, index) => (
          <button
            key={fit}
            ref={(element) => {
              legend.current[index] = element;
            }}
            type="button"
            aria-pressed={filter === fit}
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
        ))}
      </div>
    </div>
  );
}

/** Weak and missing requirements, required first, each with what would change it. */
function GapsSection({ gaps }: { gaps: readonly JdFitGap[] }) {
  if (gaps.length === 0) return null;
  return (
    <section aria-labelledby="fit-gaps-title" className="rounded-panel border border-hairline bg-card p-5">
      <h3 id="fit-gaps-title" className="font-heading text-title-md text-ink">
        Gaps <span className="tabular-nums text-ink-muted">{gaps.length}</span>
      </h3>
      <p className="mt-1 text-body-md text-ink-secondary">{FIT_CHECK.gapsNote}</p>
      <ol className="mt-3 divide-y divide-hairline">
        {orderedGaps(gaps).map((gap) => (
          <li key={gap.requirement_id} className="py-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-ink">{gap.text}</span>
              <ImportancePill importance={gap.importance} />
              <FitBadge fit={gap.fit} />
            </div>
            <p className="mt-1 text-body-sm text-ink-secondary">{gapNextStep(gap)}</p>
          </li>
        ))}
      </ol>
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

/** Placeholders in the report's own layout while the evaluation runs. */
export function FitReportSkeleton() {
  return (
    <div className="space-y-5">
      <p className="text-body-sm text-ink-muted">Evaluating · this can take up to a minute.</p>
      <div aria-hidden className="space-y-3">
        <div className="h-5 w-2/3 animate-pulse rounded-full bg-subtle motion-reduce:animate-none" />
        <div className="h-3 w-full animate-pulse rounded-full bg-subtle motion-reduce:animate-none" />
        <div className="h-3 w-3/5 animate-pulse rounded-full bg-subtle motion-reduce:animate-none" />
      </div>
      <div aria-hidden className="space-y-3">
        {[0, 1, 2].map((row) => (
          <div key={row} className="rounded-panel border border-hairline bg-card p-4">
            <div className="h-4 w-3/4 animate-pulse rounded-full bg-subtle motion-reduce:animate-none" />
            <div className="mt-3 h-12 w-full animate-pulse rounded-control bg-subtle motion-reduce:animate-none" />
            <div className="mt-3 h-4 w-1/2 animate-pulse rounded-full bg-subtle motion-reduce:animate-none" />
          </div>
        ))}
      </div>
    </div>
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
  filesSearched,
  elapsedMs,
  onAnnounce,
}: {
  report: JdFitResponse;
  checkId?: string | null;
  filesSearched: number | null;
  elapsedMs: number | null;
  onAnnounce?: (message: string) => void;
}) {
  const [filter, setFilter] = useState<JdFitFitLabel | null>(null);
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
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="report-title" className="font-heading text-headline-lg text-ink">
            Fit report
          </h2>
          <p className="text-body-sm text-ink-muted">{reportHeaderLine(report.requirements.length, filesSearched, elapsedMs)}</p>
        </div>
        <p className="mt-2 max-w-3xl text-body-lg text-ink">{verdictSentence(report)}</p>
        <RequirementBar report={report} filter={filter} onChoose={choose} />
      </section>

      {shown.map((group) =>
        group.items.length === 0 ? (
          <div key={group.fit} className="flex flex-wrap items-center gap-3 rounded-panel border border-hairline bg-card p-4">
            <p className="text-body-md text-ink-secondary">No requirements are {FIT_LABEL_DISPLAY[group.fit].text}.</p>
            <Button variant="ghost" onClick={() => choose(null)}>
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

      <ReportDetails report={report} />

      {report.status === "no_evidence" && (
        <Link href="/experience" className="inline-flex items-center gap-1 text-body-md font-semibold text-cobalt hover:underline">
          Go to Experience <ArrowIcon size={14} />
        </Link>
      )}
    </div>
  );
}
