"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CheckIcon, LockIcon, WarningIcon } from "@/app/components/icons";
import { GATE } from "@/app/lib/experience/workspace/copy";
import { reviewProgress, type ApprovalGate as Gate, type GateItem, type GateTarget, type GateWarning, type ReviewProgress } from "@/app/lib/experience/workspace/gate";
import ConfirmInline from "../../_components/ConfirmInline";
import { Button, Pill } from "../../_components/ui";

/** Pill wording and tone per review state: green only when nothing blocks and every experience is checked (F1). */
function statusPill(gate: Gate, progress: ReviewProgress) {
  if (progress.state === "blocked") return { tone: "amber" as const, text: GATE.left(gate.remaining) };
  if (progress.state === "unchecked") return { tone: "neutral" as const, text: GATE.toCheck(progress.unchecked) };
  return { tone: "green" as const, text: GATE.ready };
}

const BAR_TONE = { blocked: "bg-amber", unchecked: "bg-ink-secondary", ready: "bg-green" } as const;

/** "Approve without checking N experiences?", shared by the gate and the phone approve bar. */
export function ApproveUncheckedConfirm({
  count,
  busy,
  onConfirm,
  onKeepReviewing,
}: {
  count: number;
  busy: boolean;
  onConfirm: () => void;
  onKeepReviewing: () => void;
}) {
  return (
    <ConfirmInline
      tone="caution"
      title={GATE.confirmUncheckedTitle(count)}
      body={GATE.confirmUncheckedBody}
      confirmLabel={GATE.approveAnyway}
      cancelLabel={GATE.keepReviewing}
      busy={busy}
      onConfirm={onConfirm}
      onCancel={onKeepReviewing}
    />
  );
}

/**
 * "Before you can approve": one checklist for the warnings acknowledgement, the unassigned blocks (one line, a link per
 * paragraph, fixed in the document with "Add to …" or "Exclude"), missing spans, the no-evidence condition and the last
 * save or approval errors. A clear gate says "No blockers" rather than claiming the review is done, and the
 * non-blocking "N of M checked" tally sits under the list. The gate never scrolls inside itself and carries no Approve
 * button (F2, F3): the compact sticky header holds Approve at `lg` and up and the bottom approve bar below it, so review
 * keeps one primary control. On wide screens the unchecked confirmation opens here.
 */
export default function ApprovalGate({
  gate,
  acknowledgements,
  phase,
  onAcknowledge,
  onJump,
  onReload,
  onConfirmApprove,
  onKeepReviewing,
  confirming,
  blockLabelFor,
  tally,
  className = "",
}: {
  gate: Gate;
  /** The unchecked-experiences confirmation is open. */
  confirming: boolean;
  onConfirmApprove: () => void;
  onKeepReviewing: () => void;
  /** Cards the reviewer marked checked; never affects whether Approve is enabled. */
  tally: { checked: number; total: number };
  className?: string;
  blockLabelFor: (blockId: string) => string;
  acknowledgements: { warnings: boolean };
  phase: "saving" | "approving" | null;
  onAcknowledge: (field: "warnings", value: boolean) => void;
  onJump: (target: GateTarget) => void;
  onReload: () => void;
}) {
  const progress = reviewProgress(gate, tally);
  const pill = statusPill(gate, progress);

  return (
    <section aria-labelledby="approval-gate-title" className={`rounded-panel border border-hairline bg-card p-4 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="approval-gate-title" className="font-heading text-title-sm text-ink">
          {GATE.title}
        </h2>
        <span className="flex items-center gap-2">
          <Link href="/help#review" className="text-body-sm font-semibold text-cobalt hover:underline">
            {GATE.howToReview}
          </Link>
          <Pill tone={pill.tone}>
            <span aria-live="polite">{pill.text}</span>
          </Pill>
        </span>
      </div>
      <div
        className="mt-3 h-1.5 overflow-hidden rounded-full bg-subtle"
        role="progressbar"
        aria-label={GATE.progressLabel}
        aria-valuemin={0}
        aria-valuemax={progress.total}
        aria-valuenow={progress.done}
      >
        <div className={`h-full rounded-full ${BAR_TONE[progress.state]}`} style={{ width: `${progress.percent}%` }} />
      </div>

      {gate.items.length === 0 ? (
        <div className="mt-3">
          <p className={`flex items-center gap-2 text-body-md font-semibold ${progress.state === "ready" ? "text-green" : "text-ink"}`}>
            <CheckIcon size={16} /> {GATE.noBlockers}
          </p>
          <p className="text-body-sm text-ink-secondary">{GATE.noBlockersBody}</p>
        </div>
      ) : (
        <ul className="mt-3 space-y-2">
          {gate.items.map((item) => (
            <GateRow
              key={item.key}
              item={item}
              warnings={gate.warnings}
              acknowledgements={acknowledgements}
              onAcknowledge={onAcknowledge}
              onJump={onJump}
              onReload={onReload}
              blockLabelFor={blockLabelFor}
            />
          ))}
        </ul>
      )}

      {confirming && (
        <div data-gate-confirm className="mt-4 scroll-mt-40 max-lg:hidden">
          <ApproveUncheckedConfirm count={progress.unchecked} busy={phase !== null} onConfirm={onConfirmApprove} onKeepReviewing={onKeepReviewing} />
        </div>
      )}
      <p className="mt-3 text-body-sm tabular-nums text-ink-secondary">{GATE.checkedTally(tally.checked, tally.total)}</p>
      <p id="approval-gate-footer" className="mt-2 text-body-sm text-ink-muted">
        {gate.footer}
      </p>
    </section>
  );
}

function GateRow({
  item,
  warnings,
  acknowledgements,
  onAcknowledge,
  onJump,
  onReload,
  blockLabelFor,
}: {
  item: GateItem;
  warnings: GateWarning[];
  blockLabelFor: (blockId: string) => string;
  acknowledgements: { warnings: boolean };
  onAcknowledge: (field: "warnings", value: boolean) => void;
  onJump: (target: GateTarget) => void;
  onReload: () => void;
}) {
  if (item.checkbox && item.target.kind === "acknowledgement") {
    return (
      <WarningsRow
        checked={acknowledgements[item.target.field]}
        label={item.label}
        warnings={warnings}
        onAcknowledge={(value) => onAcknowledge("warnings", value)}
        onJump={onJump}
        blockLabelFor={blockLabelFor}
      />
    );
  }

  const tone = item.kind === "field-error" || item.kind === "field-errors" ? "text-red" : "text-amber-text";
  return (
    <li className="flex items-start gap-2 rounded-control border border-hairline p-2 text-body-md">
      <WarningIcon size={16} className={`mt-0.5 shrink-0 ${tone}`} />
      <div className="min-w-0 flex-1">
        <p className="text-ink">{item.label}</p>
        {item.kind === "unassigned-blocks" && item.links ? (
          <>
            <p className="text-body-sm text-ink-secondary">{GATE.unassignedHint}</p>
            {/* Every paragraph stays one link and the chips wrap; the list never scrolls inside the gate (F3). */}
            <ul aria-label={item.label} className="mt-1.5 flex flex-wrap gap-1.5">
              {item.links.map((link) => (
                <li key={link.label}>
                  <button
                    type="button"
                    onClick={() => onJump(link.target)}
                    className="relative hit-44 rounded-full border border-sand-border bg-sand-wash px-2 text-label-md text-sand-label hover:underline"
                  >
                    {link.label}
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : item.kind === "field-errors" && item.links ? (
          <ul className="mt-1 space-y-1">
            {item.links.map((link, index) => (
              <li key={index} className="text-body-sm text-ink-secondary">
                {link.label}{" "}
                {link.target.kind !== "none" && (
                  <button type="button" onClick={() => onJump(link.target)} className="font-semibold text-cobalt hover:underline">
                    {GATE.showWhere}
                  </button>
                )}
              </li>
            ))}
          </ul>
        ) : item.stale ? (
          <button type="button" onClick={onReload} className="text-body-sm font-semibold text-cobalt hover:underline">
            {GATE.reload}
          </button>
        ) : item.target.kind !== "none" ? (
          <button type="button" onClick={() => onJump(item.target)} className="text-body-sm font-semibold text-cobalt hover:underline">
            {item.kind === "missing-spans" ? GATE.goToFirst : GATE.showWhere}
          </button>
        ) : null}
      </div>
    </li>
  );
}

/**
 * The warnings acknowledgement: the warnings' text sits in an expandable list, each warning that names a block links to
 * it, and the checkbox stays disabled until the list has been opened once (an already ticked box stays usable).
 */
function WarningsRow({
  checked,
  label,
  warnings,
  onAcknowledge,
  onJump,
  blockLabelFor,
}: {
  checked: boolean;
  label: string;
  warnings: GateWarning[];
  onAcknowledge: (value: boolean) => void;
  onJump: (target: GateTarget) => void;
  blockLabelFor: (blockId: string) => string;
}) {
  const [opened, setOpened] = useState(false);
  const enabled = opened || checked;
  return (
    <li className="rounded-control border border-hairline p-2">
      <label className={`flex items-start gap-2 text-body-md ${enabled ? "cursor-pointer text-ink" : "text-ink-secondary"}`}>
        <input
          type="checkbox"
          checked={checked}
          disabled={!enabled}
          aria-describedby={enabled ? undefined : "warnings-read-first"}
          onChange={(event) => onAcknowledge(event.target.checked)}
          className="mt-1 size-4 accent-cobalt disabled:cursor-not-allowed"
        />
        <span>{label}</span>
      </label>
      {!enabled && (
        <p id="warnings-read-first" className="pl-6 text-body-sm text-ink-muted">
          {GATE.readFirst}
        </p>
      )}
      <details className="mt-1 pl-6" onToggle={(event) => event.currentTarget.open && setOpened(true)}>
        <summary onClick={() => setOpened(true)} className="w-fit cursor-pointer text-body-sm font-semibold text-cobalt hover:underline">{GATE.showWarnings(warnings.length)}</summary>
        <ul className="mt-1 space-y-1">
          {warnings.map((warning, index) => (
            <li key={index} className="text-body-sm text-ink-secondary">
              {warning.text}
              {warning.blockIds.map((blockId) => (
                <button
                  key={blockId}
                  type="button"
                  onClick={() => onJump({ kind: "block", blockId })}
                  className="relative hit-44 ml-1.5 rounded-full border border-sand-border bg-sand-wash px-2 text-label-md text-sand-label hover:underline"
                >
                  {blockLabelFor(blockId)}
                </button>
              ))}
            </li>
          ))}
        </ul>
      </details>
    </li>
  );
}

/**
 * Approve in the compact sticky header at `lg` and up (F2): the same state, label and handler as the phone bar, so the
 * review keeps one primary control and the label still tracks "Approve · N items left".
 */
export function HeaderApprove({
  gate,
  busy,
  phase,
  onApprove,
}: {
  gate: Gate;
  busy: boolean;
  phase: "saving" | "approving" | null;
  onApprove: () => void;
}) {
  const locked = gate.button.state === "locked";
  const label = phase === "saving" ? GATE.saving : phase === "approving" ? GATE.approving : gate.button.label;
  return (
    <Button
      variant="primary"
      data-header-approve
      busy={phase !== null}
      disabled={locked || busy}
      onClick={onApprove}
      aria-describedby="approval-gate-footer"
      aria-keyshortcuts="Meta+Enter Control+Enter"
      title={GATE.approveHint}
    >
      {locked && <LockIcon size={16} />}
      {label}
    </Button>
  );
}

/** The approve control and gate state for narrow screens: a bar pinned to the bottom of the viewport. */
export function ApproveBar({
  gate,
  busy,
  phase,
  tally,
  onApprove,
  confirming,
  onConfirmApprove,
  onKeepReviewing,
}: {
  gate: Gate;
  busy: boolean;
  phase: "saving" | "approving" | null;
  tally: { checked: number; total: number };
  onApprove: () => void;
  confirming: boolean;
  onConfirmApprove: () => void;
  onKeepReviewing: () => void;
}) {
  const progress = reviewProgress(gate, tally);
  const pill = statusPill(gate, progress);
  const locked = gate.button.state === "locked";
  const label = phase === "saving" ? GATE.saving : phase === "approving" ? GATE.approving : gate.button.label;
  const barRef = useRef<HTMLDivElement>(null);
  // Notices sit above this bar rather than covering it (F4): publish its height while it is shown.
  useEffect(() => {
    const bar = barRef.current;
    const root = document.documentElement;
    if (!bar) return;
    const publish = () => root.style.setProperty("--approve-bar-height", `${bar.offsetHeight}px`);
    publish();
    const observer = new ResizeObserver(publish);
    observer.observe(bar);
    return () => {
      observer.disconnect();
      root.style.removeProperty("--approve-bar-height");
    };
  }, []);
  return (
    <div ref={barRef} data-approve-bar className="fixed inset-x-0 bottom-0 z-30 border-t border-hairline bg-raised px-4 py-3 shadow-raised lg:hidden">
      {confirming && (
        <div className="mx-auto mb-3 max-w-[1040px]">
          <ApproveUncheckedConfirm count={progress.unchecked} busy={phase !== null} onConfirm={onConfirmApprove} onKeepReviewing={onKeepReviewing} />
        </div>
      )}
      <div className={`mx-auto flex max-w-[1040px] items-center gap-3 ${confirming ? "hidden" : ""}`}>
        <div className="min-w-0 flex-1 text-body-sm">
          <p className={`font-semibold ${pill.tone === "green" ? "text-green" : pill.tone === "amber" ? "text-amber-text" : "text-ink"}`}>
            {progress.state === "blocked" ? GATE.left(gate.remaining) : `${GATE.noBlockers} · ${pill.text}`}
          </p>
          <p className="tabular-nums text-ink-secondary">{GATE.checkedTally(tally.checked, tally.total)}</p>
        </div>
        <Button variant="primary" busy={phase !== null} disabled={locked || busy} onClick={onApprove} aria-keyshortcuts="Meta+Enter Control+Enter">
          {locked && <LockIcon size={16} />}
          {label}
        </Button>
      </div>
    </div>
  );
}
