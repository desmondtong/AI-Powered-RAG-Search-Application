"use client";

import { FIGURES } from "@/app/lib/pipelineExplainer/content";
import { EXAMPLE_INJECTED_LINE, EXAMPLE_JD_LINES, EXAMPLE_REQUIREMENTS } from "@/app/lib/pipelineExplainer/example";
import { Figure } from "../Figure";
import { ObjectChip } from "../ObjectChip";

const CATEGORY_LABEL: Record<string, string> = {
  "technical-skill": "technical skill",
  responsibility: "responsibility",
  "years-of-experience": "years of experience",
  education: "education",
  "soft-skill": "soft skill",
};

function describe(step: number) {
  if (step === 0) return `A job description of ${EXAMPLE_JD_LINES.length} lines, including one that tries to give an instruction.`;
  if (step === 1) return `${EXAMPLE_REQUIREMENTS.length} requirements extracted, three required and one preferred.`;
  if (step === 2) return `Each requirement typed: ${EXAMPLE_REQUIREMENTS.map((r) => `${r.id} ${CATEGORY_LABEL[r.category]}`).join(", ")}.`;
  return "The injected line produced no requirement and has no effect.";
}

export default function RequirementsFigure() {
  return (
    <Figure id="requirements" copy={FIGURES.requirements} describe={describe}>
      {(step) => (
        <div className="grid gap-4 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <ol className="space-y-1 rounded-control border border-hairline bg-subtle p-3 font-mono text-body-sm">
            {EXAMPLE_JD_LINES.map((line, index) => {
              const injected = index === EXAMPLE_INJECTED_LINE;
              const used = EXAMPLE_REQUIREMENTS.some((requirement) => requirement.line === index);
              return (
                <li
                  key={line}
                  data-injected={injected || undefined}
                  className={`rounded-sm px-1 transition-colors duration-300 ${step >= 1 && used ? "bg-amber-wash text-ink" : "text-ink-secondary"} ${step === 3 && injected ? "bg-red-wash text-red line-through" : ""}`}
                >
                  {line}
                  {step === 3 && injected && <span className="ml-2 no-underline">← data, not an instruction</span>}
                </li>
              );
            })}
          </ol>
          <div className="space-y-2">
            {step === 0 && <p className="text-body-md text-ink-muted">Waiting for the requirement call…</p>}
            {step >= 1 &&
              EXAMPLE_REQUIREMENTS.map((requirement, index) => (
                <div key={requirement.id} className="explainer-rise" style={{ animationDelay: `${index * 80}ms` }}>
                  <ObjectChip kind="requirement" tag={requirement.id} running={requirement.id === "R1"} className="w-full">
                    <span className="block">
                      {requirement.text} <span className="text-label-md text-ink-muted">· {requirement.importance}</span>
                    </span>
                    {step >= 2 && (
                      <span className="mt-1 block space-y-0.5 text-label-md text-ink-secondary">
                        <span className="block">Category: {CATEGORY_LABEL[requirement.category]}</span>
                        <span className="block">
                          Key terms:{" "}
                          {requirement.key_terms.length === 0
                            ? "none"
                            : requirement.key_terms.map((term) => (
                                <code key={term} className="mr-1 rounded-sm border border-hairline bg-card px-1">
                                  {term}
                                </code>
                              ))}
                        </span>
                        <span className="block">Query: “{requirement.retrieval_query}”</span>
                        {requirement.years && (
                          <span className="block">
                            Years: {requirement.years.term}, at least {requirement.years.minimum}
                          </span>
                        )}
                      </span>
                    )}
                  </ObjectChip>
                </div>
              ))}
          </div>
        </div>
      )}
    </Figure>
  );
}
