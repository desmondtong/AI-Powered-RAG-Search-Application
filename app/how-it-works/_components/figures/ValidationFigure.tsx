"use client";

import { FIGURES } from "@/app/lib/pipelineExplainer/content";
import { VALIDATION_CASES, VALIDATION_PROVIDED_HANDLES } from "@/app/lib/pipelineExplainer/example";
import { validateClaim, type FitLabel, type ValidationRule } from "@/app/lib/pipelineExplainer/model/validation";
import { Figure } from "../Figure";
import { ObjectChip } from "../ObjectChip";

const LABEL_CLASS: Record<FitLabel, string> = {
  strong: "border-fit-strong bg-fit-strong-wash text-fit-strong",
  partial: "border-fit-partial bg-fit-partial-wash text-fit-partial",
  weak: "border-fit-weak bg-fit-weak-wash text-fit-weak",
  missing: "border-fit-missing bg-fit-missing-wash text-fit-missing",
};

const RULE_TEXT: Record<ValidationRule, string> = {
  kept: "All checks pass",
  "unknown-handle": "Unknown handle dropped",
  "no-valid-citation": "Positive label without a valid citation → missing",
  "uncited-mention": "Rationale names an uncited handle → replaced, label weak",
  "below-minimum": "Years below the minimum → strong capped at partial",
};

function Label({ label }: { label: FitLabel }) {
  return <span className={`inline-block rounded-full border px-2.5 py-0.5 text-label-md capitalize transition-colors duration-500 ${LABEL_CLASS[label]}`}>{label}</span>;
}

const OUTCOMES = VALIDATION_CASES.map((claim) => ({ claim, result: validateClaim(claim, VALIDATION_PROVIDED_HANDLES) }));

export default function ValidationFigure() {
  return (
    <Figure
      id="validation"
      copy={FIGURES.validation}
      describe={(step) => {
        const { claim, result } = OUTCOMES[step];
        return `${claim.requirement}: generated ${claim.label} citing ${claim.cites.join(", ") || "nothing"}; after validation ${result.label}. ${result.rules.map((rule) => RULE_TEXT[rule]).join(". ")}.`;
      }}
    >
      {(step) => {
        const { claim, result } = OUTCOMES[step];
        return (
          <div className="space-y-3">
            <p className="text-body-sm text-ink-muted">
              Handles sent to the judge:{" "}
              {VALIDATION_PROVIDED_HANDLES.map((handle) => (
                <ObjectChip key={handle} kind="passage-handle" tag={handle} running={handle === "E1"} className="mr-1" />
              ))}
            </p>
            <div className="grid items-start gap-3 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
              <div className="rounded-control border border-hairline bg-subtle p-3">
                <p className="text-label-caps uppercase text-ink-muted">Generated · {claim.requirement}</p>
                <p className="mt-1">
                  <Label label={claim.label} /> cites{" "}
                  {claim.cites.length === 0 ? <span className="text-ink-muted">nothing</span> : claim.cites.map((handle) => <ObjectChip key={handle} kind="passage-handle" tag={handle} className="mr-1" />)}
                </p>
                <p className="mt-2 text-body-sm text-ink-secondary">“{claim.rationale}”</p>
                {claim.years && <p className="mt-1 text-label-md text-ink-muted">Computed: {claim.years.total} years · minimum {claim.years.minimum}</p>}
              </div>
              <span aria-hidden className="self-center text-center text-headline-md text-ink-subtle">→</span>
              <div key={step} className="explainer-rise rounded-control border border-hairline-strong bg-card p-3" data-testid="validated">
                <p className="text-label-caps uppercase text-ink-muted">Shown in the report</p>
                <p className="mt-1">
                  <Label label={result.label} /> cites{" "}
                  {result.cites.length === 0 ? <span className="text-ink-muted">nothing</span> : result.cites.map((handle) => <ObjectChip key={handle} kind="citation" tag={handle} className="mr-1" />)}
                </p>
                {result.removed.length > 0 && <p className="mt-1 text-label-md text-red">Removed: {result.removed.join(", ")}</p>}
                {result.rationaleReplaced && <p className="mt-1 text-label-md text-ink-secondary">Rationale replaced with a removal notice.</p>}
                <ul className="mt-2 space-y-0.5">
                  {result.rules.map((rule) => (
                    <li key={rule} className="text-label-md text-ink">
                      {rule === "kept" ? "✓" : "⚑"} {RULE_TEXT[rule]}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        );
      }}
    </Figure>
  );
}
