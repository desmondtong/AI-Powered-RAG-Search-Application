"use client";

import { useState } from "react";
import { FIGURES } from "@/app/lib/pipelineExplainer/content";
import { Figure, SwitchControl } from "../Figure";
import { ObjectChip, RunningTag } from "../ObjectChip";
import { EXAMPLE } from "./data";

const RUNNING = EXAMPLE.children.find((child) => child.running)!;

export default function EmbeddingTextFigure() {
  const [headers, setHeaders] = useState(true);
  const embedded = headers ? RUNNING.embedding_text : RUNNING.child_text;
  return (
    <Figure
      id="embedding-text"
      copy={FIGURES["embedding-text"]}
      status={headers ? "Headers shown in the embedding text." : "Headers hidden."}
      describe={() =>
        `Embedding text: ${headers ? `${RUNNING.headers.length} header lines, then ` : ""}the sentence. Cited text: the sentence alone, unchanged.`
      }
      controls={<SwitchControl id="embedding-headers" label="Show headers in the embedding text" checked={headers} onChange={setHeaders} />}
    >
      {() => (
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <p className="mb-2 text-label-caps uppercase text-ink-muted">
              Embedding text <span className="normal-case">→ turned into a vector</span>
            </p>
            <div className="rounded-control border border-cobalt bg-card p-3 font-mono text-body-sm" data-testid="embedding-text">
              <div aria-hidden={!headers} data-headers={headers} className={`grid transition-[grid-template-rows,opacity] duration-300 ${headers ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
                <div className="overflow-hidden">
                  {RUNNING.headers.map((header) => (
                    <p key={header} className="text-ink-muted">
                      {header}
                    </p>
                  ))}
                  <p aria-hidden>&nbsp;</p>
                </div>
              </div>
              <p className="text-ink">{RUNNING.child_text}</p>
            </div>
            <p className="mt-1 text-label-md text-ink-muted" data-testid="embedded-length">
              {embedded.length} characters embedded
            </p>
          </div>
          <div>
            <p className="mb-2 text-label-caps uppercase text-ink-muted">
              Cited text <span className="normal-case">→ the quote in a citation</span>
            </p>
            <ObjectChip kind="citation" running className="w-full">
              <span data-testid="cited-text">{RUNNING.child_text}</span>
            </ObjectChip>
            <p className="mt-1 text-label-md text-ink-muted">
              Never changes <RunningTag />
            </p>
          </div>
        </div>
      )}
    </Figure>
  );
}
