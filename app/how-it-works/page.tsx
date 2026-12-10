import type { Metadata } from "next";
import { PAGE_COLUMN, PageShell } from "@/app/components/PageShell";
import { ACTS, PAGE } from "@/app/lib/pipelineExplainer/content";
import { RUNNING_SENTENCE } from "@/app/lib/pipelineExplainer/example";
import { Callout, GoDeeper } from "./_components/Callout";
import { ExplainerFigure } from "./_components/ExplainerFigure";
import { Legend } from "./_components/Legend";
import { MiniMap } from "./_components/MiniMap";
import { ObjectChip } from "./_components/ObjectChip";
import { OverviewMap } from "./_components/OverviewMap";

export const metadata: Metadata = { title: PAGE.title };

/**
 * "How it works" (pipeline-explainer): a static, interactive explainer of the RAG pipeline. It makes no API request
 * and reads no user data; every figure uses synthetic data bundled with the app. Reached from Help's "How the matching
 * works" section, and framed like every other page: the shared shell and column, so its heading lines up (F24).
 */
export default function HowItWorksPage() {
  const miniMapActs = ACTS.map((act) => ({ id: act.id, kicker: act.kicker, title: act.title, sections: act.sections.map((section) => ({ id: section.id, title: section.title })) }));
  return (
    <PageShell title={PAGE.title}>
      <div className={PAGE_COLUMN}>
        <header className="mb-6 max-w-3xl">
          <p className="text-body-lg text-ink-secondary">{PAGE.intro}</p>
          <div className="mt-4 rounded-panel border border-hairline bg-card p-4">
            <p className="text-label-caps uppercase text-ink-muted">{PAGE.runningLabel}</p>
            <p className="mt-2">
              <ObjectChip kind="child-chunk" running>
                {RUNNING_SENTENCE}
              </ObjectChip>
            </p>
            <p className="mt-2 text-body-sm text-ink-muted">{PAGE.syntheticNote}</p>
          </div>
        </header>

        <div className="space-y-4">
          <OverviewMap />
          <Legend />
        </div>

        <div className="mt-8 lg:grid lg:grid-cols-[180px_minmax(0,1fr)] lg:gap-10">
          <MiniMap title={PAGE.miniMapTitle} acts={miniMapActs} />

          <div className="min-w-0 space-y-10">
            {ACTS.map((act) => (
              <section key={act.id} id={`act-${act.id}`} aria-labelledby={act.id}>
                <p className="text-label-caps uppercase text-cobalt">{act.kicker}</p>
                {/* scroll-mt keeps a linked heading below the sticky top bar. */}
                <h2 id={act.id} className="scroll-mt-20 font-heading text-headline-lg text-ink">
                  {act.title}
                </h2>
                <p className="mt-1 max-w-3xl text-body-lg text-ink-secondary">{act.lede}</p>

                {act.sections.map((section) => (
                  <section key={section.id} aria-labelledby={section.id} className="mt-8">
                    <h3 id={section.id} className="scroll-mt-20 font-heading text-headline-md text-ink">
                      {section.title}
                    </h3>
                    <div className="mt-2 max-w-3xl space-y-2 text-body-lg text-ink-secondary">
                      {section.paragraphs.map((paragraph) => (
                        <p key={paragraph}>{paragraph}</p>
                      ))}
                    </div>
                    {section.figure && <ExplainerFigure id={section.figure} />}
                    {section.callout && <Callout wrong={section.callout.wrong} right={section.callout.right} />}
                    {section.deeper && <GoDeeper title={section.deeper.title} paragraphs={section.deeper.paragraphs} />}
                  </section>
                ))}

                <aside aria-labelledby={`${act.id}-code`} className="mt-8 rounded-panel border border-hairline bg-subtle p-4">
                  <h3 id={`${act.id}-code`} className="text-label-caps uppercase text-ink-muted">
                    {PAGE.inTheCode} · {act.title}
                  </h3>
                  <ul className="mt-2 space-y-1">
                    {act.inTheCode.map((entry) => (
                      <li key={entry.path} className="text-body-sm text-ink-secondary">
                        <code className="break-all text-ink">{entry.path}</code> · {entry.note}
                      </li>
                    ))}
                  </ul>
                </aside>
              </section>
            ))}
          </div>
        </div>
      </div>
    </PageShell>
  );
}
