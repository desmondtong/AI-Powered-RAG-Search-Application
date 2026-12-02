"use client";

import { useMemo, useState } from "react";
import { FIGURES, PAGE } from "@/app/lib/pipelineExplainer/content";
import { EXPLAINER_NUMBERS as N } from "@/app/lib/pipelineExplainer/numbers";
import { ChoiceControl, Figure } from "../Figure";
import { GoDeeper } from "../Callout";
import { SNAPSHOT } from "./data";

const QUERY_LABEL: Record<string, string> = {
  running: "Running example query",
  paraphrase: "Paraphrase",
  "exact-term": "Exact tool name",
};

const W = 560;
const H = 340;
const PAD = 24;

export default function EmbeddingSpaceFigure() {
  const embedding = SNAPSHOT.embedding;
  const [queryId, setQueryId] = useState("running");

  const scale = useMemo(() => {
    if (!embedding) return null;
    const xs = [...embedding.points.map((p) => p.x), ...embedding.queries.map((q) => q.x)];
    const ys = [...embedding.points.map((p) => p.y), ...embedding.queries.map((q) => q.y)];
    const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    return {
      x: (value: number) => PAD + ((value - minX) / (maxX - minX || 1)) * (W - 2 * PAD),
      y: (value: number) => H - PAD - ((value - minY) / (maxY - minY || 1)) * (H - 2 * PAD),
    };
  }, [embedding]);

  if (!embedding || !scale) {
    return (
      <figure aria-labelledby="embedding-space-title" className="my-6 rounded-panel border border-dashed border-hairline-strong bg-subtle p-5" data-figure="embedding-space">
        <h4 id="embedding-space-title" className="font-heading text-title-sm text-ink">
          {FIGURES["embedding-space"].title}
        </h4>
        <p className="mt-2 text-body-md text-ink-secondary" data-testid="embedding-missing">
          The embedding snapshot has not been generated yet. It is made once from real {N.embeddingDimensions}-dimensional embeddings of the
          synthetic passages, by running <code>npm run explainer:snapshot</code> with a Gemini API key, and committed with the app.
        </p>
      </figure>
    );
  }

  const query = embedding.queries.find((candidate) => candidate.id === queryId)!;
  const neighbourIds = new Set(query.neighbours.map((neighbour) => neighbour.id));
  const byId = new Map(embedding.points.map((point) => [point.id, point]));
  const runningPoint = embedding.points.find((point) => point.running);
  const runningRank = runningPoint ? query.neighbours.findIndex((neighbour) => neighbour.id === runningPoint.id) + 1 : 0;
  const status = `${query.neighbours.length} nearest passages highlighted for "${query.text}"${runningRank ? `; the running example is number ${runningRank}` : ""}.`;
  const { provenance } = embedding;

  return (
    <div>
      <Figure
        id="embedding-space"
        copy={FIGURES["embedding-space"]}
        status={status}
        describe={() => `A map of ${embedding.points.length} synthetic passages. ${status} Positions are approximate.`}
        controls={
          <ChoiceControl
            name="embedding-query"
            legend="Query"
            value={queryId}
            options={embedding.queries.map((candidate) => ({ value: candidate.id, label: `${QUERY_LABEL[candidate.id] ?? candidate.id}: “${candidate.text}”` }))}
            onChange={setQueryId}
          />
        }
      >
        {() => (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_240px]">
            <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full rounded-control border border-hairline bg-subtle" aria-hidden>
              {query.neighbours.map((neighbour) => {
                const point = byId.get(neighbour.id)!;
                return (
                  <line
                    key={`${query.id}-${neighbour.id}`}
                    x1={scale.x(query.x)}
                    y1={scale.y(query.y)}
                    x2={scale.x(point.x)}
                    y2={scale.y(point.y)}
                    stroke="var(--cobalt)"
                    strokeOpacity={0.35}
                    strokeDasharray="3 3"
                  />
                );
              })}
              {embedding.points.map((point) => {
                const highlighted = neighbourIds.has(point.id);
                return (
                  <circle
                    key={point.id}
                    cx={scale.x(point.x)}
                    cy={scale.y(point.y)}
                    r={point.running ? 7 : highlighted ? 5 : 3}
                    fill={highlighted || point.running ? "var(--cobalt)" : "var(--ink-subtle)"}
                    fillOpacity={highlighted || point.running ? 0.9 : 0.35}
                    stroke={point.running ? "var(--card)" : "none"}
                    strokeWidth={2}
                    className="transition-[r,fill-opacity] duration-300"
                  >
                    <title>{point.text}</title>
                  </circle>
                );
              })}
              <g transform={`translate(${scale.x(query.x)} ${scale.y(query.y)})`} className="transition-transform duration-500">
                <path d="M0 -9 L2.6 -2.8 L9 -2.8 L3.8 1.2 L5.8 7.6 L0 3.8 L-5.8 7.6 L-3.8 1.2 L-9 -2.8 L-2.6 -2.8 Z" fill="var(--amber)" stroke="var(--card)" strokeWidth={1.5} />
              </g>
            </svg>
            <ol className="space-y-1 text-body-sm" data-testid="neighbours">
              {query.neighbours.map((neighbour, index) => {
                const point = byId.get(neighbour.id)!;
                return (
                  <li key={neighbour.id} data-running={point.running || undefined} className={`flex gap-2 rounded-sm px-1.5 py-0.5 ${point.running ? "bg-evidence-wash ring-1 ring-cobalt" : ""}`}>
                    <span className="w-4 shrink-0 text-ink-muted tabular-nums">{index + 1}</span>
                    <span className="min-w-0 flex-1 truncate text-ink" title={point.text}>
                      {point.label}
                    </span>
                    <span className="shrink-0 text-ink-muted tabular-nums">{neighbour.similarity.toFixed(3)}</span>
                  </li>
                );
              })}
            </ol>
          </div>
        )}
      </Figure>
      <p className="-mt-3 mb-3 text-body-sm text-ink-muted">
        The star is the query; dots are passages; dashed lines join the query to its nearest neighbours ranked in the full {provenance.dimensions}-dimensional space. Positions on this 2-D map are approximate.
      </p>
      <GoDeeper title="Where this map comes from">
        <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1">
          <dt className="font-semibold text-ink">Embedding model</dt>
          <dd>{provenance.model}{provenance.model_version ? ` (${provenance.model_version})` : ""}</dd>
          <dt className="font-semibold text-ink">Dimensions</dt>
          <dd>{provenance.dimensions}</dd>
          <dt className="font-semibold text-ink">Task types</dt>
          <dd>
            {provenance.document_task_type} for passages, {provenance.query_task_type} for queries
          </dd>
          <dt className="font-semibold text-ink">Projection</dt>
          <dd>
            {provenance.projection}, components {provenance.components[0] + 1} and {provenance.components[1] + 1} (
            {Math.round((provenance.explained_variance[0] + provenance.explained_variance[1]) * 100)}% of variance)
          </dd>
          <dt className="font-semibold text-ink">Generated</dt>
          <dd>{provenance.generated_at}</dd>
          <dt className="font-semibold text-ink">Passages</dt>
          <dd>{provenance.point_count}, all synthetic</dd>
        </dl>
        <p>{PAGE.syntheticNote}</p>
      </GoDeeper>
    </div>
  );
}
