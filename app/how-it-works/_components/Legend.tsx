import { PAGE } from "@/app/lib/pipelineExplainer/content";
import { OBJECT_KINDS, VOCABULARY } from "@/app/lib/pipelineExplainer/vocabulary";
import { ObjectChip, RunningTag } from "./ObjectChip";

/** Names every object treatment the figures use (spec: Consistent visual vocabulary). */
export function Legend() {
  return (
    <section aria-labelledby="legend-title" className="rounded-panel border border-hairline bg-card p-4">
      <h2 id="legend-title" className="font-heading text-title-sm text-ink">
        {PAGE.legendTitle}
      </h2>
      <p className="mt-1 text-body-sm text-ink-secondary">{PAGE.legendHint}</p>
      <dl className="mt-3 grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {OBJECT_KINDS.map((kind) => (
          <div key={kind} className="flex items-start gap-3">
            <dt className="shrink-0">
              <ObjectChip kind={kind}>{VOCABULARY[kind].label}</ObjectChip>
            </dt>
            <dd className="pt-1 text-body-sm text-ink-secondary">{VOCABULARY[kind].description}</dd>
          </div>
        ))}
        <div className="flex items-start gap-3">
          <dt className="shrink-0">
            <ObjectChip kind="child-chunk" running>
              Running example
            </ObjectChip>
          </dt>
          <dd className="pt-1 text-body-sm text-ink-secondary">
            Outlined and tagged <RunningTag /> wherever it appears.
          </dd>
        </div>
      </dl>
    </section>
  );
}
