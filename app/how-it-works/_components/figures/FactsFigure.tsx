"use client";

import { useState } from "react";
import { FIGURES } from "@/app/lib/pipelineExplainer/content";
import { FACTS_TODAY, FACT_MINIMUMS, FACT_PERIODS } from "@/app/lib/pipelineExplainer/example";
import { monthIndex, yearsFact } from "@/app/lib/pipelineExplainer/model/periods";
import { ChoiceControl, Figure } from "../Figure";

const MODEL = yearsFact(FACT_PERIODS, FACTS_TODAY);
const FROM = monthIndex("2019-01");
const TO = monthIndex(FACTS_TODAY) + 2;
const W = 860;
const LEFT = 190;
const ROW = 30;
const x = (month: number) => LEFT + ((month - FROM) / (TO - FROM)) * (W - LEFT - 10);

/** Months covered by more than one counted period, as [start, end] runs. */
const OVERLAPS = (() => {
  const runs: Array<[number, number]> = [];
  for (let month = FROM; month <= TO; month += 1) {
    const covering = MODEL.intervals.filter((interval) => interval.start <= month && month <= interval.end).length;
    if (covering > 1) {
      const last = runs[runs.length - 1];
      if (last && last[1] === month - 1) last[1] = month;
      else runs.push([month, month]);
    }
  }
  return runs;
})();

export default function FactsFigure() {
  const [minimum, setMinimum] = useState(String(FACT_MINIMUMS[0]));
  const min = Number(minimum);
  const below = MODEL.totalYears < min;

  const describe = (step: number) =>
    [
      `${MODEL.intervals.length + MODEL.unknownIds.length} experiences name TypeScript.`,
      `${MODEL.overlapMonths} overlapping months are counted once.`,
      `${MODEL.unknownIds.length} period could not be read as dates and is counted as unknown.`,
      `Total ${MODEL.totalYears} years against a minimum of ${min}: ${below ? "below the minimum, so the label cannot be strong" : "the minimum is met"}.`,
    ]
      .slice(0, step + 1)
      .join(" ");

  return (
    <Figure
      id="facts"
      copy={FIGURES.facts}
      describe={describe}
      status={`Total ${MODEL.totalYears} years; minimum ${min}.`}
      controls={
        <ChoiceControl
          name="facts-minimum"
          legend="The job description asks for"
          value={minimum}
          options={FACT_MINIMUMS.map((value) => ({ value: String(value), label: `${value}+ years` }))}
          onChange={setMinimum}
        />
      }
    >
      {(step) => (
        <div>
          <svg viewBox={`0 0 ${W} ${FACT_PERIODS.length * ROW + 40}`} className="h-auto w-full" aria-hidden>
            {[2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026].map((year) => (
              <g key={year}>
                <line x1={x(year * 12)} x2={x(year * 12)} y1={0} y2={FACT_PERIODS.length * ROW} stroke="var(--hairline)" />
                <text x={x(year * 12) + 2} y={FACT_PERIODS.length * ROW + 14} fontSize={11} fill="var(--ink-muted)">
                  {year}
                </text>
              </g>
            ))}
            {step >= 1 &&
              OVERLAPS.map(([start, end]) => (
                <rect key={start} x={x(start)} y={0} width={x(end + 1) - x(start)} height={FACT_PERIODS.length * ROW} fill="var(--amber-wash)" stroke="var(--amber)" strokeDasharray="3 2" className="explainer-fade" />
              ))}
            {FACT_PERIODS.map((period, row) => {
              const interval = MODEL.intervals.find((candidate) => candidate.id === period.id);
              const y = row * ROW + 6;
              return (
                <g key={period.id}>
                  <text x={0} y={y + 13} fontSize={12} fill="var(--ink)">
                    {period.title.length > 22 ? `${period.title.slice(0, 21)}…` : period.title}
                  </text>
                  {interval ? (
                    <rect
                      x={x(interval.start)}
                      y={y}
                      width={x(interval.end + 1) - x(interval.start)}
                      height={18}
                      rx={4}
                      fill="var(--evidence-wash)"
                      stroke={period.example ? "var(--cobalt)" : "var(--evidence-border)"}
                      strokeWidth={period.example ? 2 : 1}
                    />
                  ) : (
                    <g opacity={step >= 2 ? 1 : 0.5} className="transition-opacity duration-300">
                      <rect x={LEFT} y={y} width={W - LEFT - 10} height={18} rx={4} fill="none" stroke="var(--hairline-strong)" strokeDasharray="4 3" />
                      <text x={LEFT + 8} y={y + 13} fontSize={11} fill="var(--ink-muted)">
                        {period.label} · {step >= 2 ? "unknown, not counted" : "?"}
                      </text>
                    </g>
                  )}
                  {interval && (
                    <text x={x(interval.start) + 6} y={y + 13} fontSize={11} fill="var(--ink)">
                      {period.label}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
          {step === 3 && (
            <p className={`explainer-rise mt-2 rounded-control border px-3 py-2 text-body-md ${below ? "border-amber-border bg-amber-wash text-ink" : "border-green-border bg-green-wash text-ink"}`} data-testid="facts-total">
              Total: <strong>{MODEL.totalYears} years</strong> ({MODEL.totalMonths} months, {MODEL.overlapMonths} overlapping months counted once). Minimum: {min}.{" "}
              {below ? "Below the minimum: a strong label is capped at partial." : "The minimum is met; the fact is context, and the label still has to cite passages."}
            </p>
          )}
        </div>
      )}
    </Figure>
  );
}
