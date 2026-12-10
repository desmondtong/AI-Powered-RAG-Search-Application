"use client";

import Link from "next/link";
import { useState } from "react";
import { CheckIcon, LockIcon, WarningIcon } from "@/app/components/icons";
import { GATE } from "@/app/lib/experience/workspace/copy";
import type { ApprovalGate as Gate, GateItem, GateTarget, GateWarning } from "@/app/lib/experience/workspace/gate";
import { Button, Pill } from "../../_components/ui";

/**
 * "Before you can approve": one checklist for the warnings acknowledgement, each unassigned block (fixed in the
 * document with "Add to …" or "Exclude"), missing spans, the no-evidence condition and the last save or approval
 * errors. The button reads "Approve · N items left" (locked), "Save & approve" or "Approve". A clear gate says "No
 * blockers" rather than claiming the review is done; the non-blocking "N of M checked" tally sits beside the button.
 * Below `lg` the sticky approve bar carries the button instead, so this one is hidden there.
 */
export default function ApprovalGate({
  gate,
  acknowledgements,
  busy,
  phase,
  onAcknowledge,
  onJump,
  onReload,
  onApprove,
  blockLabelFor,
  tally,
  className = "",
}: {
  gate: Gate;
  /** Cards the reviewer marked checked; never affects whether Approve is enabled. */
  tally: { checked: number; total: number };
  className?: string;
  blockLabelFor: (blockId: string) => string;
  acknowledgements: { warnings: boolean };
  busy: boolean;
  phase: "saving" | "approving" | null;
  onAcknowledge: (field: "warnings", value: boolean) => void;
  onJump: (target: GateTarget) => void;
  onReload: () => void;
  onApprove: () => void;
}) {
  const total = gate.items.reduce((sum, item) => sum + item.count, 0);
  const done = total - gate.remaining;
  const percent = total === 0 ? 100 : Math.round((done / total) * 100);
  const locked = gate.button.state === "locked";
  const label = phase === "saving" ? GATE.saving : phase === "approving" ? GATE.approving : gate.button.label;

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
          <Pill tone={gate.remaining === 0 ? "green" : "amber"}>
            <span aria-live="polite">{gate.remaining === 0 ? GATE.ready : GATE.left(gate.remaining)}</span>
          </Pill>
        </span>
      </div>
      <div
        className="mt-3 h-1.5 overflow-hidden rounded-full bg-subtle"
        role="progressbar"
        aria-label="Approval checklist progress"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
      >
        <div className={`h-full rounded-full ${gate.remaining === 0 ? "bg-green" : "bg-amber"}`} style={{ width: `${percent}%` }} />
      </div>

      {gate.items.length === 0 ? (
        <div className="mt-3">
          <p className="flex items-center gap-2 text-body-md font-semibold text-green">
            <CheckIcon size={16} /> {GATE.noBlockers}
          </p>
          <p className="text-body-sm text-ink-secondary">{GATE.noBlockersBody}</p>
        </div>
      ) : (
        <ul className="mt-3 max-h-64 space-y-2 overflow-auto lg:max-h-48">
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

      <div className="mt-4 flex items-center gap-3 max-lg:hidden">
        <Button
          variant="primary"
          className="flex-1"
          busy={phase !== null}
          disabled={locked || busy}
          onClick={onApprove}
          aria-describedby="approval-gate-footer"
        >
          {locked && <LockIcon size={16} />}
          {label}
        </Button>
        <span className="shrink-0 text-body-sm tabular-nums text-ink-secondary">{GATE.checkedTally(tally.checked, tally.total)}</span>
      </div>
      <p className="mt-3 text-body-sm tabular-nums text-ink-secondary lg:hidden">{GATE.checkedTally(tally.checked, tally.total)}</p>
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

  const tone = item.kind === "field-error" ? "text-red" : "text-amber-text";
  return (
    <li className="flex items-start gap-2 rounded-control border border-hairline p-2 text-body-md">
      <WarningIcon size={16} className={`mt-0.5 shrink-0 ${tone}`} />
      <div className="min-w-0 flex-1">
        <p className="text-ink">{item.label}</p>
        {item.stale ? (
          <button type="button" onClick={onReload} className="text-body-sm font-semibold text-cobalt hover:underline">
            {GATE.reload}
          </button>
        ) : item.target.kind !== "none" ? (
          <button type="button" onClick={() => onJump(item.target)} className="text-body-sm font-semibold text-cobalt hover:underline">
            {item.kind === "missing-spans" ? "Go to the first one" : item.kind === "unassigned-block" ? `Go to ${item.target.kind === "block" ? blockLabelFor(item.target.blockId) : "block"}` : "Show where"}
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

/** The approve control and gate state for narrow screens: a bar pinned to the bottom of the viewport. */
export function ApproveBar({
  gate,
  busy,
  phase,
  tally,
  onApprove,
}: {
  gate: Gate;
  busy: boolean;
  phase: "saving" | "approving" | null;
  tally: { checked: number; total: number };
  onApprove: () => void;
}) {
  const locked = gate.button.state === "locked";
  const label = phase === "saving" ? GATE.saving : phase === "approving" ? GATE.approving : gate.button.label;
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-hairline bg-raised px-4 py-3 shadow-raised lg:hidden">
      <div className="mx-auto flex max-w-[1040px] items-center gap-3">
        <div className="min-w-0 flex-1 text-body-sm">
          <p className={`font-semibold ${gate.remaining === 0 ? "text-green" : "text-amber-text"}`}>
            {gate.remaining === 0 ? GATE.noBlockers : GATE.left(gate.remaining)}
          </p>
          <p className="tabular-nums text-ink-secondary">{GATE.checkedTally(tally.checked, tally.total)}</p>
        </div>
        <Button variant="primary" busy={phase !== null} disabled={locked || busy} onClick={onApprove}>
          {locked && <LockIcon size={16} />}
          {label}
        </Button>
      </div>
    </div>
  );
}
