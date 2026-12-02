"use client";

import { FIGURES } from "@/app/lib/pipelineExplainer/content";
import { RUNNING_SENTENCE } from "@/app/lib/pipelineExplainer/example";
import { Figure } from "../Figure";
import { ObjectChip } from "../ObjectChip";
import { EXAMPLE, blockTag } from "./data";

const RUNNING = EXAMPLE.children.find((child) => child.running)!;

const DESCRIPTIONS = [
  "A strong claim for R1 citing handle E1.",
  `E1 resolves to ${EXAMPLE.file_name}, version 1, the Lumen Freight experience, and span ${blockTag(RUNNING.block_id)} characters ${RUNNING.start} to ${RUNNING.end}.`,
  "The file's page opens at that version.",
  "The cited sentence is highlighted because the text at those offsets equals the quote.",
];

/** Abstract shapes only (design D7): a claim, a resolved citation and a document; no real screen is reproduced. */
export default function OpenInSourceSchematic() {
  return (
    <Figure id="open-in-source" copy={FIGURES["open-in-source"]} describe={(step) => DESCRIPTIONS[step]}>
      {(step) => (
        <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <div className="space-y-2">
            <div className="rounded-control border border-fit-strong bg-fit-strong-wash p-3">
              <p className="text-label-md text-ink">
                R1 · <span className="font-semibold text-fit-strong">strong</span>
              </p>
              <p className="mt-1">
                <ObjectChip kind="passage-handle" tag="E1" running />
              </p>
            </div>
            {step >= 1 && (
              <div className="explainer-rise">
                <ObjectChip kind="citation" running className="w-full">
                  <span className="block space-y-0.5 text-label-md text-ink-secondary">
                    <span className="block">file: {EXAMPLE.file_name}</span>
                    <span className="block">revision: version 1 (approved hash)</span>
                    <span className="block">experience: Lumen Freight Dispatch Platform</span>
                    <span className="block">kind: {RUNNING.evidence_kinds.join(", ")}</span>
                    <span className="block">
                      span: {`{ ${blockTag(RUNNING.block_id)}, ${RUNNING.start}, ${RUNNING.end} }`}
                    </span>
                  </span>
                </ObjectChip>
              </div>
            )}
          </div>
          <div className={`rounded-control border bg-raised p-3 shadow-raised transition-opacity duration-500 ${step >= 2 ? "border-hairline-strong opacity-100" : "border-hairline opacity-30"}`}>
            <p className="mb-2 text-label-caps uppercase text-ink-muted">{EXAMPLE.file_name} · version 1</p>
            <div className="space-y-1.5 text-body-sm text-ink-secondary">
              {EXAMPLE.blocks.slice(0, 5).map((block) =>
                block.text === RUNNING_SENTENCE ? (
                  <p key={block.block_id}>
                    <mark data-highlighted={step === 3} className={`explainer-highlight rounded-sm text-ink ${step === 3 ? "is-on" : ""}`}>
                      {block.text}
                    </mark>
                  </p>
                ) : (
                  <p key={block.block_id} className="line-clamp-1">
                    {block.text}
                  </p>
                ),
              )}
            </div>
          </div>
        </div>
      )}
    </Figure>
  );
}
