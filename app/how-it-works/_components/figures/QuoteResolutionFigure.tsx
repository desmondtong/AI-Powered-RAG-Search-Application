"use client";

import { EXAMPLE_QUOTES } from "@/app/lib/pipelineExplainer/example";
import { FIGURES } from "@/app/lib/pipelineExplainer/content";
import { Figure } from "../Figure";
import { ObjectChip } from "../ObjectChip";
import { EXAMPLE, blockTag } from "./data";

const RESOLUTION_LABEL: Record<string, string> = {
  exact: "Exact match",
  normalized: "Normalised match",
  "whole-block-fallback": "Whole-block fallback",
};

/** Shows the doubled space the model wrote, so the reader can see why only a folded match works. */
function visibleSpaces(text: string) {
  return text.replace(/ {2,}/g, (run) => "␣".repeat(run.length));
}

function describe(step: number) {
  if (step === 0) return "The model returns a block ID and a quote for each reference, never character offsets.";
  const resolution = EXAMPLE.quote_resolutions[step - 1];
  return `${RESOLUTION_LABEL[resolution.resolution]} in block ${blockTag(resolution.block_id)}: the highlighted span is characters ${resolution.start} to ${resolution.end} of the block, reading "${resolution.text}".`;
}

export default function QuoteResolutionFigure() {
  return (
    <Figure id="quote-resolution" copy={FIGURES["quote-resolution"]} describe={describe}>
      {(step) => {
        if (step === 0) {
          return (
            <div className="space-y-2">
              <p className="text-label-caps uppercase text-ink-muted">Model output (excerpt)</p>
              <pre className="overflow-x-auto rounded-control border border-hairline bg-subtle p-3 text-body-sm text-ink">
                {JSON.stringify(
                  EXAMPLE_QUOTES.map((quote) => ({ block_id: `b${quote.block}`, quote: quote.quote })),
                  null,
                  2,
                )}
              </pre>
            </div>
          );
        }
        const resolution = EXAMPLE.quote_resolutions[step - 1];
        const quote = EXAMPLE_QUOTES[step - 1];
        const block = EXAMPLE.blocks.find((candidate) => candidate.block_id === resolution.block_id)!;
        const before = block.text.slice(0, resolution.start);
        const span = block.text.slice(resolution.start, resolution.end);
        const after = block.text.slice(resolution.end);
        return (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-body-sm">
              <span className="text-ink-muted">Quote:</span>
              <code className="rounded-sm border border-hairline bg-subtle px-1.5 py-0.5 text-ink">“{visibleSpaces(quote.quote)}”</code>
              <span className="rounded-full border border-hairline-strong px-2 py-0.5 text-label-md text-ink">{RESOLUTION_LABEL[resolution.resolution]}</span>
            </div>
            <ObjectChip kind="source-block" tag={blockTag(block.block_id)} running={step === 1} className="w-full">
              <span className="leading-relaxed">
                {before}
                <mark key={step} className="explainer-sweep rounded-sm bg-evidence-wash px-0.5 text-evidence-text outline outline-1 outline-evidence-border">
                  {span}
                </mark>
                {after}
              </span>
            </ObjectChip>
            <p className="text-body-sm text-ink-secondary">
              Stored span: <code>{`{ block: "${blockTag(block.block_id)}", start: ${resolution.start}, end: ${resolution.end} }`}</code>. {quote.note}
            </p>
          </div>
        );
      }}
    </Figure>
  );
}
