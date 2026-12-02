"use client";

import { useMemo, useState } from "react";
import { FIGURES } from "@/app/lib/pipelineExplainer/content";
import { HYBRID_PASSAGES, HYBRID_QUERIES, HYBRID_TOP } from "@/app/lib/pipelineExplainer/example";
import { fuseRankings, keywordRanking } from "@/app/lib/pipelineExplainer/model/rrf";
import { EXPLAINER_NUMBERS as N } from "@/app/lib/pipelineExplainer/numbers";
import { ChoiceControl, Figure, RangeControl, SwitchControl } from "../Figure";

const TEXT = new Map(HYBRID_PASSAGES.map((passage) => [passage.id, passage]));
const ROW = 40;
/** Space left after the top results for the "top N" marker. */
const GAP = 22;
const offset = (index: number) => index * ROW + (index >= HYBRID_TOP ? GAP : 0);

function RankList({ title, ids, empty }: { title: string; ids: readonly string[]; empty: string }) {
  return (
    <div className="min-w-0">
      <p className="mb-1.5 text-label-caps uppercase text-ink-muted">{title}</p>
      {ids.length === 0 ? (
        <p className="text-body-sm text-ink-muted">{empty}</p>
      ) : (
        <ol className="space-y-1">
          {ids.map((id, index) => (
            <li key={id} className={`flex gap-2 rounded-sm border px-2 py-1 text-body-sm ${TEXT.get(id)?.example ? "border-cobalt ring-1 ring-cobalt" : "border-hairline"} bg-card`}>
              <span className="w-4 shrink-0 text-ink-muted tabular-nums">{index + 1}</span>
              <span className="shrink-0 font-semibold text-ink">{id}</span>
              <span className="min-w-0 truncate text-ink-secondary" title={TEXT.get(id)?.text}>
                {TEXT.get(id)?.text}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export default function HybridSearchFigure() {
  const [requirement, setRequirement] = useState("R1");
  const [k, setK] = useState<number>(N.rrfK);
  const [keywordOn, setKeywordOn] = useState(true);
  const query = HYBRID_QUERIES.find((candidate) => candidate.requirement === requirement)!;
  const keyword = useMemo(() => (keywordOn ? keywordRanking(HYBRID_PASSAGES, query.key_terms, query.vector) : []), [keywordOn, query]);
  const fused = useMemo(() => fuseRankings(query.vector, keyword, k), [query, keyword, k]);
  const top = fused.slice(0, HYBRID_TOP).map((result) => result.id);
  const status = `Top ${HYBRID_TOP} after fusion: ${top.join(", ")}.`;

  return (
    <Figure
      id="hybrid-search"
      copy={FIGURES["hybrid-search"]}
      status={status}
      describe={() =>
        `Requirement ${query.label}. Vector ranking ${query.vector.join(", ")}. Keyword ranking ${keyword.length ? keyword.join(", ") : "off"}. Fused with k = ${k}. ${status}`
      }
      controls={
        <div className="space-y-3">
          <ChoiceControl
            name="hybrid-requirement"
            legend="Requirement"
            value={requirement}
            options={HYBRID_QUERIES.map((candidate) => ({ value: candidate.requirement, label: candidate.label }))}
            onChange={setRequirement}
          />
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <RangeControl id="rrf-k" label="k" value={k} min={0} max={200} step={1} onChange={setK} format={(value) => (value === N.rrfK ? `${value} (production)` : String(value))} />
            <SwitchControl id="hybrid-keyword" label="Keyword side on" checked={keywordOn} onChange={setKeywordOn} />
          </div>
        </div>
      }
    >
      {() => (
        <div className="grid gap-4 lg:grid-cols-3">
          <RankList title="Vector ranking (by meaning)" ids={query.vector} empty="" />
          <RankList
            title={`Keyword ranking (${query.key_terms.join(", ")})`}
            ids={keyword}
            empty={keywordOn ? "No passage contains the key terms." : "Keyword side switched off."}
          />
          <div className="min-w-0">
            <p className="mb-1.5 text-label-caps uppercase text-ink-muted">Fused (RRF)</p>
            <ol className="relative" style={{ height: offset(fused.length) }} data-testid="fused">
              {fused.map((result, index) => {
                const passage = TEXT.get(result.id)!;
                const inTop = index < HYBRID_TOP;
                return (
                  <li
                    key={result.id}
                    data-id={result.id}
                    className={`absolute inset-x-0 flex h-9 items-center gap-2 rounded-sm border px-2 text-body-sm transition-transform duration-500 ${inTop ? "bg-evidence-wash" : "bg-card opacity-70"} ${passage.example ? "border-cobalt ring-1 ring-cobalt" : "border-hairline"}`}
                    style={{ transform: `translateY(${offset(index)}px)` }}
                  >
                    <span className="w-4 shrink-0 text-ink-muted tabular-nums">{index + 1}</span>
                    <span className="shrink-0 font-semibold text-ink">{result.id}</span>
                    <span className="min-w-0 flex-1 truncate text-label-md text-ink-secondary">
                      {result.vectorRank ? `1/(${k}+${result.vectorRank})` : ""}
                      {result.vectorRank && result.keywordRank ? " + " : ""}
                      {result.keywordRank ? `1/(${k}+${result.keywordRank})` : ""}
                    </span>
                    <span className="shrink-0 text-label-md text-ink tabular-nums">{result.score.toFixed(4)}</span>
                  </li>
                );
              })}
              <li aria-hidden className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-cobalt" style={{ top: HYBRID_TOP * ROW + 2 }}>
                <span className="absolute right-0 top-0.5 text-label-caps uppercase text-cobalt">↑ top {HYBRID_TOP} results</span>
              </li>
            </ol>
          </div>
        </div>
      )}
    </Figure>
  );
}
