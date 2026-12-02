"use client";

import { useState } from "react";
import { FIGURES } from "@/app/lib/pipelineExplainer/content";
import { eligibility, exampleReachable, type EligibilityScenario } from "@/app/lib/pipelineExplainer/model/eligibility";
import { ChoiceControl, Figure } from "../Figure";
import { ObjectChip } from "../ObjectChip";

const SCENARIOS: ReadonlyArray<{ value: EligibilityScenario; label: string }> = [
  { value: "live", label: "Live" },
  { value: "new-draft", label: "New draft started" },
  { value: "superseded", label: "Version 2 indexed" },
  { value: "deleted", label: "File deleted" },
];

const EXPLANATION: Record<EligibilityScenario, string> = {
  live: "The file is live and version 1 is its active indexed revision, so its chunks are searchable.",
  "new-draft": "A new draft is not on the chain: it has no chunks until it is approved and indexed. Version 1 stays searchable meanwhile.",
  superseded: "Publishing version 2 moved the active pointer and deleted version 1's parents; their chunks went with them. Only version 2 can be retrieved or cited.",
  deleted: "A deleted file is off the chain, so none of its chunks can be retrieved or cited.",
};

export default function EligibilityFigure() {
  const [scenario, setScenario] = useState<EligibilityScenario>("live");
  const state = eligibility(scenario);
  const reachable = exampleReachable(scenario);
  const status = `${state.searchable.length} chunks searchable. The running example's version 1 chunks ${reachable ? "can" : "can no longer"} be retrieved or cited.`;

  return (
    <Figure
      id="eligibility"
      copy={FIGURES.eligibility}
      status={status}
      describe={() => `${EXPLANATION[scenario]} ${status}`}
      controls={<ChoiceControl name="eligibility-scenario" legend="Scenario" value={scenario} options={SCENARIOS} onChange={setScenario} />}
    >
      {() => (
        <div className="space-y-3">
          <div className="flex flex-wrap items-start gap-3">
            <div className={`rounded-control border px-3 py-2 transition-opacity duration-300 ${state.fileDeleted ? "border-red-border bg-red-wash opacity-70" : "border-hairline-strong bg-raised"}`}>
              <p className="text-label-caps uppercase text-ink-muted">File</p>
              <p className="text-body-md text-ink">lumen-freight-dispatch.docx</p>
              <p className={`text-label-md ${state.fileDeleted ? "text-red" : "text-green"}`}>{state.fileDeleted ? "deleted" : "live"}</p>
            </div>
            <span aria-hidden className="self-center text-ink-subtle">→</span>
            <ul className="flex flex-col gap-2">
              {state.revisions.map((revision) => {
                const onChain = revision.active && revision.status === "indexed" && !state.fileDeleted;
                return (
                  <li key={revision.id} className={`rounded-control border px-3 py-2 transition-[opacity,border-color] duration-300 ${onChain ? "border-cobalt bg-card" : "border-dashed border-hairline bg-subtle opacity-70"}`}>
                    <p className="text-body-md text-ink">
                      {revision.label} <span className="text-label-md text-ink-muted">· {revision.status}{revision.active ? " · active" : ""}</span>
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {revision.chunks.length === 0 ? (
                        <span className="text-label-md text-ink-muted">{revision.status === "draft" ? "no chunks yet" : "parents and chunks deleted"}</span>
                      ) : (
                        revision.chunks.map((chunk, index) => (
                          <ObjectChip key={chunk} kind="child-chunk" tag={`c${index + 1}`} running={revision.id === "v1" && index === 0} dimmed={!onChain}>
                            <span className={onChain ? "" : "line-through"}>{onChain ? "searchable" : "unreachable"}</span>
                          </ObjectChip>
                        ))
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
          <p className="text-body-sm text-ink-secondary" data-testid="eligibility-explanation">
            {EXPLANATION[scenario]}
          </p>
        </div>
      )}
    </Figure>
  );
}
