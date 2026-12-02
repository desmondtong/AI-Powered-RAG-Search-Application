import { PAGE, STAGES } from "@/app/lib/pipelineExplainer/content";

const ACT_LABEL = { ingest: "Ingest", index: "Index", retrieve: "Retrieve and judge" } as const;

/** The pipeline at a glance: every stage in order, each a link to where it is explained. */
export function OverviewMap() {
  return (
    <nav aria-labelledby="overview-title" className="rounded-panel border border-hairline bg-card p-4">
      <h2 id="overview-title" className="font-heading text-title-sm text-ink">
        {PAGE.overviewTitle}
      </h2>
      <p className="mt-1 text-body-sm text-ink-secondary">{PAGE.overviewHint}</p>
      <ol className="mt-3 flex flex-wrap items-center gap-y-2">
        {STAGES.map((stage, index) => (
          <li key={stage.id} className="flex items-center">
            <a
              href={`#${stage.anchor}`}
              className="group flex flex-col items-center rounded-control border border-hairline bg-subtle px-3 py-1.5 hover:border-cobalt focus-visible:border-cobalt"
            >
              <span className="text-body-md font-semibold text-ink group-hover:text-cobalt">{stage.label}</span>
              <span className="text-label-caps uppercase text-ink-muted">{ACT_LABEL[stage.act]}</span>
            </a>
            {index < STAGES.length - 1 && (
              <span aria-hidden className="mx-1 text-ink-subtle sm:mx-2">
                →
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
