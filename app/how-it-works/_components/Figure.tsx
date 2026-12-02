"use client";

import type { ReactNode } from "react";
import { ArrowIcon, RefreshIcon } from "@/app/components/icons";
import type { FigureCopy } from "@/app/lib/pipelineExplainer/content";
import { useStepper } from "./useStepper";

interface FigureProps {
  id: string;
  copy: FigureCopy;
  /** Renders the figure for a step (0-based). */
  children: (step: number) => ReactNode;
  /** Text equivalent of what the current step shows, for assistive technology. */
  describe: (step: number) => string;
  /** Parameter controls (sliders, switches) shown under the figure. */
  controls?: ReactNode;
  /** Extra live text appended to the caption, such as a result that a control changed. */
  status?: string;
}

/**
 * The shared figure frame (design D4): title, the figure itself as one labelled image region, a caption for the
 * current step announced politely, and Back / Next / Replay with "Step N of M" for multi-step figures. Single-step
 * figures are driven by their `controls` instead.
 */
export function Figure({ id, copy, children, describe, controls, status }: FigureProps) {
  const stepper = useStepper(copy.steps.length);
  const multi = stepper.count > 1;
  const titleId = `${id}-title`;
  const caption = copy.steps[stepper.step];

  return (
    <figure aria-labelledby={titleId} className="explainer-figure my-6 overflow-hidden rounded-panel border border-hairline bg-card" data-figure={id}>
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-hairline bg-subtle px-4 py-3">
        <h4 id={titleId} className="font-heading text-title-sm text-ink">
          {copy.title}
        </h4>
        {multi && (
          <p className="text-label-md text-ink-muted" data-testid="step-position">
            Step {stepper.step + 1} of {stepper.count}
          </p>
        )}
      </div>

      <div role="img" aria-label={describe(stepper.step)} className="explainer-motion px-4 py-5">
        {children(stepper.step)}
      </div>

      <figcaption className="border-t border-hairline px-4 py-3">
        <p aria-live="polite" className="text-body-md text-ink-secondary" data-testid="figure-caption">
          {caption}
          {status ? <span className="sr-only"> {status}</span> : null}
        </p>
        {controls && <div className="mt-3">{controls}</div>}
        {multi && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="button" onClick={stepper.back} disabled={stepper.atStart} className={buttonClass}>
              <ArrowIcon className="rotate-180" size={14} /> Back
            </button>
            {stepper.atEnd ? (
              <button type="button" onClick={stepper.replay} className={primaryClass}>
                <RefreshIcon size={14} /> Replay
              </button>
            ) : (
              <button type="button" onClick={stepper.next} className={primaryClass}>
                Next <ArrowIcon size={14} />
              </button>
            )}
          </div>
        )}
      </figcaption>
    </figure>
  );
}

const buttonClass =
  "inline-flex h-8 items-center gap-1.5 rounded-control border border-hairline-strong bg-card px-3 text-label-md text-ink hover:bg-subtle disabled:cursor-not-allowed disabled:border-hairline disabled:text-disabled-text";
const primaryClass =
  "inline-flex h-8 items-center gap-1.5 rounded-control bg-cobalt px-3 text-label-md text-on-cobalt hover:bg-cobalt-hover";

/** A labelled range control with its current value. */
export function RangeControl(props: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  format?: (value: number) => string;
}) {
  const { id, label, value, min, max, step, onChange, format = String } = props;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <label htmlFor={id} className="text-label-md text-ink">
        {label}
      </label>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="w-48 max-w-full accent-[var(--cobalt)]"
      />
      <output htmlFor={id} className="min-w-16 text-label-md text-ink-secondary tabular-nums">
        {format(value)}
      </output>
    </div>
  );
}

/** A labelled checkbox switch. */
export function SwitchControl(props: { id: string; label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label htmlFor={props.id} className="inline-flex items-center gap-2 text-label-md text-ink">
      <input
        id={props.id}
        type="checkbox"
        checked={props.checked}
        onChange={(event) => props.onChange(event.target.checked)}
        className="size-4 accent-[var(--cobalt)]"
      />
      {props.label}
    </label>
  );
}

/** A labelled radio group. */
export function ChoiceControl<T extends string>(props: {
  name: string;
  legend: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <legend className="mb-1 w-full text-label-md text-ink-muted">{props.legend}</legend>
      {props.options.map((option) => (
        <label key={option.value} className="inline-flex items-center gap-1.5 text-label-md text-ink">
          <input
            type="radio"
            name={props.name}
            value={option.value}
            checked={props.value === option.value}
            onChange={() => props.onChange(option.value)}
            className="size-4 accent-[var(--cobalt)]"
          />
          {option.label}
        </label>
      ))}
    </fieldset>
  );
}
