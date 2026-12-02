"use client";

import { CheckIcon, LockIcon } from "@/app/components/icons";
import { FIGURES } from "@/app/lib/pipelineExplainer/content";
import { Figure } from "../Figure";

type BlockState = "cited" | "structural" | "excluded" | "unassigned";

/** Abstract blocks only: no real screen, control or copy is reproduced (design D7). */
const STATES: BlockState[][] = [
  ["structural", "cited", "cited", "unassigned", "cited", "unassigned", "cited"],
  ["structural", "cited", "cited", "cited", "cited", "excluded", "cited"],
  ["structural", "cited", "cited", "cited", "cited", "excluded", "cited"],
  ["structural", "cited", "cited", "cited", "cited", "excluded", "cited"],
];

const STYLE: Record<BlockState, { className: string; label: string; mark: string }> = {
  cited: { className: "border-evidence-border bg-evidence-wash", label: "cited", mark: "✓" },
  structural: { className: "border-hairline-strong bg-subtle", label: "structural", mark: "H" },
  excluded: { className: "border-hairline bg-card opacity-60 [background-image:repeating-linear-gradient(135deg,transparent_0_6px,var(--hairline)_6px_7px)]", label: "excluded", mark: "–" },
  unassigned: { className: "border-sand-border bg-sand-wash", label: "unassigned", mark: "?" },
};

function describe(step: number) {
  const states = STATES[step];
  const count = (state: BlockState) => states.filter((value) => value === state).length;
  const base = `${count("cited")} blocks cited, ${count("structural")} structural, ${count("excluded")} excluded, ${count("unassigned")} unassigned.`;
  if (step === 0) return `${base} Approval is locked.`;
  if (step === 1) return `${base} One block was added as evidence and one excluded.`;
  if (step === 2) return `${base} Approval is unlocked.`;
  return `${base} The version is approved and frozen with a content hash.`;
}

export default function ReviewSchematic() {
  return (
    <Figure id="review-schematic" copy={FIGURES["review-schematic"]} describe={describe}>
      {(step) => {
        const unlocked = step >= 2;
        return (
          <div className="flex flex-wrap items-center gap-6">
            <ol className="flex w-64 max-w-full flex-col gap-1.5" aria-hidden>
              {STATES[step].map((state, index) => (
                <li
                  key={index}
                  data-state={state}
                  className={`flex h-6 items-center justify-between rounded-sm border px-2 text-label-md text-ink-secondary transition-[background-color,border-color,opacity] duration-500 ${STYLE[state].className}`}
                  style={{ width: `${[55, 80, 95, 90, 75, 85, 60][index]}%` }}
                >
                  <span>b{index + 1}</span>
                  <span>
                    {STYLE[state].mark} {STYLE[state].label}
                  </span>
                </li>
              ))}
            </ol>
            <div className="flex flex-col items-start gap-3">
              <span
                data-testid="approval-marker"
                data-unlocked={unlocked}
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-label-md transition-colors duration-500 ${unlocked ? "border-green-border bg-green-wash text-green" : "border-hairline-strong bg-subtle text-ink-muted"}`}
              >
                {unlocked ? <CheckIcon size={14} /> : <LockIcon size={14} />}
                {unlocked ? "Approval unlocked" : "Approval locked"}
              </span>
              {step === 3 && (
                <span className="explainer-rise inline-flex items-center gap-2 rounded-full border border-cobalt px-3 py-1 text-label-md text-cobalt">
                  <LockIcon size={14} /> Version 1 · content hash frozen
                </span>
              )}
            </div>
          </div>
        );
      }}
    </Figure>
  );
}
