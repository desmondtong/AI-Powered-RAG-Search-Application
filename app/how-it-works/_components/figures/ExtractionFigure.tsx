"use client";

import { LockIcon } from "@/app/components/icons";
import { FIGURES } from "@/app/lib/pipelineExplainer/content";
import { Figure } from "../Figure";
import { ObjectChip } from "../ObjectChip";
import { EXAMPLE, blockTag } from "./data";

const DESCRIPTIONS = [
  `An uploaded file named ${EXAMPLE.file_name}.`,
  "The file's text, pulled out in reading order as one run of text.",
  `The text cut into ${EXAMPLE.blocks.length} ordered source blocks, b1 to b${EXAMPLE.blocks.length}; the running example is b3.`,
  "The same blocks, now frozen: every later reference points into them.",
];

export default function ExtractionFigure() {
  return (
    <Figure id="extraction" copy={FIGURES.extraction} describe={(step) => DESCRIPTIONS[step]}>
      {(step) => (
        <div className="grid gap-4 md:grid-cols-[180px_minmax(0,1fr)]">
          <div className="flex items-start justify-center">
            <div className={`relative w-36 rounded-control border border-hairline-strong bg-raised p-3 shadow-raised transition-transform duration-500 ${step === 0 ? "scale-100" : "scale-90 opacity-80"}`}>
              <div aria-hidden className="absolute right-0 top-0 size-5 rounded-bl-control border-b border-l border-hairline bg-subtle" />
              <p className="text-label-md text-ink">DOCX</p>
              <div aria-hidden className="mt-2 space-y-1.5">
                {[90, 70, 100, 85, 60, 95, 40].map((width, index) => (
                  <div key={index} className="h-1.5 rounded-full bg-hairline" style={{ width: `${width}%` }} />
                ))}
              </div>
              <p className="mt-2 truncate text-label-caps text-ink-muted">{EXAMPLE.file_name}</p>
            </div>
          </div>

          <div className="min-w-0">
            {step === 0 && <p className="text-body-md text-ink-muted">Nothing extracted yet.</p>}
            {step === 1 && (
              <p className="rounded-control border border-hairline bg-subtle p-3 font-mono text-body-sm leading-relaxed text-ink-secondary">
                {EXAMPLE.blocks.map((block) => block.text).join(" ").slice(0, 520)}…
              </p>
            )}
            {step >= 2 && (
              <ol className="space-y-1.5">
                {EXAMPLE.blocks.map((block, index) => (
                  <li key={block.block_id} className="explainer-rise" style={{ animationDelay: `${index * 60}ms` }}>
                    <ObjectChip kind="source-block" tag={blockTag(block.block_id)} running={index === 2} className="w-full">
                      <span className="line-clamp-2">{block.text}</span>
                    </ObjectChip>
                  </li>
                ))}
              </ol>
            )}
            {step === 3 && (
              <p className="explainer-rise mt-3 inline-flex items-center gap-2 rounded-full border border-green-border bg-green-wash px-3 py-1 text-label-md text-green">
                <LockIcon size={14} /> Frozen · stored with a text hash and parser version
              </p>
            )}
          </div>
        </div>
      )}
    </Figure>
  );
}
