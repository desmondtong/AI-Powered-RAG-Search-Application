import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PAGE_COLUMN, PageShell } from "@/app/components/PageShell";
import { HELP_PAGE, HELP_SECTIONS, interviewHelp, type HelpBlock } from "@/app/lib/experience/workspace/help";
import { interviewOffer } from "@/app/lib/gapInterview/offer";

export const metadata: Metadata = { title: HELP_PAGE.title };

/** Paragraphs, steps and definitions keep a readable measure (F34): `max-w-prose` holds lines to about 65 characters. */
function Block({ block }: { block: HelpBlock }) {
  if (block.kind === "paragraph") return <p className="max-w-prose text-body-md text-pretty text-ink-secondary">{block.text}</p>;
  if (block.kind === "link") {
    return (
      <p>
        <Link href={block.href} className="text-body-md font-semibold text-cobalt hover:text-cobalt-hover hover:underline">
          {block.text}
        </Link>
      </p>
    );
  }
  if (block.kind === "steps") {
    return (
      <ol className="space-y-2">
        {block.items.map((item, index) => (
          <li key={item} className="flex gap-3 text-body-md text-ink-secondary">
            <span
              aria-hidden
              className="grid size-6 shrink-0 place-items-center rounded-full border border-hairline bg-subtle text-label-md text-ink-secondary"
            >
              {index + 1}
            </span>
            <span className="max-w-prose pt-0.5 text-pretty">{item}</span>
          </li>
        ))}
      </ol>
    );
  }
  return (
    <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-[max-content_1fr]">
      {block.items.map((item) => (
        <div key={item.term} className="contents">
          <dt className="text-body-md font-semibold text-ink">{item.term}</dt>
          <dd className="mb-2 max-w-prose text-body-md text-pretty text-ink-secondary sm:mb-0">{item.description}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Read per request, because interviews are switched on and off without a new build. */
async function InterviewHelp() {
  return interviewHelp(await interviewOffer()).map((block, index) => <Block key={index} block={block} />);
}

/**
 * The single home for how-to content (in-app-help). Static: no API request, so it renders fully even when the
 * experience API is down. Add a section in `HELP_SECTIONS` when a feature ships.
 */
export default function HelpPage() {
  return (
    <PageShell title={HELP_PAGE.title}>
      <div className={`${PAGE_COLUMN} lg:grid lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-10`}>
        {/* Sticky beside the sections on wide screens (top bar is h-14); stacked above them on narrow ones. */}
        <nav aria-labelledby="help-toc-title" className="mb-6 lg:sticky lg:top-22 lg:mb-0 lg:self-start">
          <h2 id="help-toc-title" className="mb-2 text-label-caps uppercase text-ink-muted">
            {HELP_PAGE.onThisPage}
          </h2>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 lg:flex-col">
            {HELP_SECTIONS.map((section) => (
              <li key={section.id}>
                <a href={`#${section.id}`} className="text-body-md font-semibold text-cobalt hover:text-cobalt-hover hover:underline">
                  {section.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="space-y-6">
          {HELP_SECTIONS.map((section) => (
            <section
              key={section.id}
              aria-labelledby={section.id}
              className="space-y-4 rounded-panel border border-hairline bg-card p-6"
            >
              {/* scroll-mt keeps a linked heading below the sticky top bar. */}
              <h2 id={section.id} className="scroll-mt-20 font-heading text-headline-md text-ink">
                {section.title}
              </h2>
              {section.blocks.map((block, index) => (
                <Block key={index} block={block} />
              ))}
              {section.id === "fit-check" && (
                <Suspense fallback={null}>
                  <InterviewHelp />
                </Suspense>
              )}
            </section>
          ))}
        </div>
      </div>
    </PageShell>
  );
}
