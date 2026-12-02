"use client";

import { useMemo, useState } from "react";
import { FIGURES } from "@/app/lib/pipelineExplainer/content";
import { PACKING_DEFAULT_BUDGET, PACKING_EXPERIENCES, PACKING_MAX_BUDGET, PACKING_MIN_BUDGET, PACKING_RANKINGS } from "@/app/lib/pipelineExplainer/example";
import { packContext } from "@/app/lib/pipelineExplainer/model/packing";
import { EXPLAINER_NUMBERS as N, formatNumber } from "@/app/lib/pipelineExplainer/numbers";
import { Figure, RangeControl } from "../Figure";

const TITLE = new Map(PACKING_EXPERIENCES.map((experience) => [experience.id, experience]));

const MODE: Record<string, { label: string; className: string }> = {
  whole: { label: "whole", className: "border-cobalt bg-evidence-wash text-ink" },
  partial: { label: "partial: matched passages only", className: "border-amber-border bg-amber-wash text-ink" },
  shared: { label: "already packed, shared", className: "border-hairline bg-subtle text-ink-secondary" },
  skipped: { label: "does not fit", className: "border-dashed border-hairline bg-card text-ink-muted line-through" },
};

export default function ContextPackingFigure() {
  const [budget, setBudget] = useState(PACKING_DEFAULT_BUDGET);
  const result = useMemo(() => packContext(PACKING_EXPERIENCES, PACKING_RANKINGS, budget, N.experiencesPerRequirement), [budget]);
  const packed = result.placements.filter((placement) => placement.mode === "whole" || placement.mode === "partial");
  const status = `${formatNumber(result.used)} of ${formatNumber(budget)} characters used. ${packed
    .map((placement) => `${placement.experience} ${placement.mode}`)
    .join(", ")}.`;
  const rounds = Math.max(...result.placements.map((placement) => placement.round));

  return (
    <Figure
      id="context-packing"
      copy={FIGURES["context-packing"]}
      status={status}
      describe={() => `Budget ${formatNumber(budget)} characters. ${status}`}
      controls={
        <RangeControl
          id="packing-budget"
          label="Context budget (scaled down)"
          value={budget}
          min={PACKING_MIN_BUDGET}
          max={PACKING_MAX_BUDGET}
          step={100}
          onChange={setBudget}
          format={(value) => `${formatNumber(value)} chars`}
        />
      }
    >
      {() => (
        <div className="space-y-4">
          <div>
            <p className="mb-1 text-label-md text-ink-secondary">
              Budget: {formatNumber(result.used)} / {formatNumber(budget)} characters
            </p>
            <div className="flex h-8 w-full overflow-hidden rounded-control border border-hairline-strong bg-subtle" aria-hidden>
              {packed.map((placement) => (
                <div
                  key={placement.experience}
                  className={`flex items-center justify-center border-r border-card text-label-md transition-[width] duration-500 ${placement.mode === "whole" ? "bg-evidence-wash text-evidence-text" : "bg-amber-wash text-amber-text"} ${TITLE.get(placement.experience)?.example ? "ring-2 ring-inset ring-cobalt" : ""}`}
                  style={{ width: `${(placement.chars / budget) * 100}%` }}
                >
                  {placement.experience}
                </div>
              ))}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] border-separate border-spacing-1 text-body-sm">
              <thead>
                <tr>
                  <th className="text-left text-label-caps uppercase text-ink-muted">Requirement</th>
                  {Array.from({ length: rounds }, (_, index) => (
                    <th key={index} className="text-left text-label-caps uppercase text-ink-muted">
                      Round {index + 1}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {PACKING_RANKINGS.map((ranking) => (
                  <tr key={ranking.requirement}>
                    <th scope="row" className="text-left font-semibold text-ink">
                      {ranking.requirement}
                    </th>
                    {Array.from({ length: rounds }, (_, index) => {
                      const placement = result.placements.find((candidate) => candidate.requirement === ranking.requirement && candidate.round === index + 1);
                      if (!placement) return <td key={index} />;
                      const experience = TITLE.get(placement.experience)!;
                      return (
                        <td key={index} data-mode={placement.mode} className={`rounded-sm border px-2 py-1 align-top transition-colors duration-300 ${MODE[placement.mode].className}`}>
                          <span className="font-semibold">{placement.experience}</span> {experience.title}
                          <span className="block text-label-caps uppercase">{MODE[placement.mode].label}</span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Figure>
  );
}
