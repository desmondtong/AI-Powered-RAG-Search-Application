"use client";

import { useMemo, useState } from "react";
import { FIGURES } from "@/app/lib/pipelineExplainer/content";
import { maxForTarget, splitText } from "@/app/lib/pipelineExplainer/model/chunking";
import { EXPLAINER_NUMBERS as N, formatNumber } from "@/app/lib/pipelineExplainer/numbers";
import { Figure, RangeControl } from "../Figure";
import { ObjectChip } from "../ObjectChip";
import { EXAMPLE, blockTag } from "./data";

const CUT_LABEL: Record<string, string> = {
  "\n\n": "after a blank line",
  "\n": "after a line break",
  ". ": "after a sentence",
  "; ": "after a semicolon",
  ", ": "after a comma",
  " ": "after a space",
  max: "at the maximum",
  end: "end of span",
};

/** Evidence spans in document order, one per evidence item (all whole blocks in the example). */
const SPANS = (() => {
  const seen = new Set<string>();
  return EXAMPLE.children
    .filter((child) => (seen.has(child.block_id) ? false : (seen.add(child.block_id), true)))
    .map((child) => {
      const block = EXAMPLE.blocks.find((candidate) => candidate.block_id === child.block_id)!;
      return { blockId: child.block_id, text: block.text, running: child.running, kinds: child.evidence_kinds };
    });
})();

export default function ChunkingFigure() {
  const [target, setTarget] = useState<number>(N.childTargetCharacters);
  const max = maxForTarget(target, N.childTargetCharacters, N.childMaxCharacters);
  const chunked = useMemo(() => SPANS.map((span) => ({ ...span, parts: splitText(span.text, target, max) })), [target, max]);
  const total = chunked.reduce((sum, span) => sum + span.parts.length, 0);
  const status = `${total} child chunks at a target of ${formatNumber(target)} characters (maximum ${formatNumber(max)}).`;
  const parent = EXAMPLE.parents[0];

  return (
    <Figure
      id="chunking"
      copy={FIGURES.chunking}
      status={status}
      describe={() => `One parent of ${formatNumber(parent.parent_text.length)} characters. ${status}`}
      controls={
        <RangeControl
          id="chunk-target"
          label="Child target size"
          value={target}
          min={200}
          max={N.childMaxCharacters}
          step={50}
          onChange={setTarget}
          format={(value) => `${formatNumber(value)} chars`}
        />
      }
    >
      {() => (
        <div>
          <div className="rounded-control border border-dashed border-sand-border bg-sand-wash p-3">
            <p className="mb-2 flex flex-wrap items-center gap-2 text-label-md text-sand-label">
              <span className="font-semibold">P</span> Parent · Lumen Freight Dispatch Platform · {formatNumber(parent.parent_text.length)} characters (cap {formatNumber(N.parentMaxCharacters)})
            </p>
            <ol className="space-y-2">
              {chunked.map((span) => (
                <li key={span.blockId} className="rounded-sm border border-hairline bg-card/60 p-2">
                  <p className="mb-1 text-label-md text-ink-muted">
                    {blockTag(span.blockId)} · {span.kinds.join(", ")} · {formatNumber(span.text.length)} chars → {span.parts.length}{" "}
                    {span.parts.length === 1 ? "chunk" : "chunks"}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {span.parts.map((part, index) => (
                      <ObjectChip key={`${part.start}-${target}`} kind="child-chunk" tag={`c${index + 1}`} running={span.running} className="explainer-rise max-w-full">
                        <span className="line-clamp-3 text-body-sm">{part.text}</span>
                        <span className="mt-0.5 block text-label-caps uppercase text-ink-muted">
                          {formatNumber(part.text.length)} chars · cut {CUT_LABEL[part.cut]}
                        </span>
                      </ObjectChip>
                    ))}
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <p className="mt-2 text-body-sm text-ink-secondary" data-testid="chunk-count">
            {total} child chunks. At the default target ({formatNumber(N.childTargetCharacters)}), this matches what indexing produced for this file.
          </p>
        </div>
      )}
    </Figure>
  );
}
