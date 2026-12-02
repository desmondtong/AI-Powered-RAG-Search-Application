"use client";

import { useEffect, useState } from "react";
import type { ActId } from "@/app/lib/pipelineExplainer/content";

/**
 * Sticky act list for wide screens (spec: Overview map and progress). Marks the act whose section occupies the
 * reading line, using IntersectionObserver; not rendered below 1024 px.
 */
export function MiniMap({ title, acts }: { title: string; acts: ReadonlyArray<{ id: ActId; kicker: string; title: string; sections: ReadonlyArray<{ id: string; title: string }> }> }) {
  const [current, setCurrent] = useState<ActId>(acts[0].id);

  useEffect(() => {
    const elements = acts.map((act) => document.getElementById(`act-${act.id}`)).filter((el): el is HTMLElement => Boolean(el));
    const visible = new Map<string, boolean>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) visible.set(entry.target.id, entry.isIntersecting);
        const first = acts.find((act) => visible.get(`act-${act.id}`));
        if (first) setCurrent(first.id);
      },
      // The reading line: a thin band a third of the way down the viewport.
      { rootMargin: "-33% 0px -66% 0px", threshold: 0 },
    );
    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [acts]);

  return (
    <nav aria-label="Acts" className="hidden lg:sticky lg:top-22 lg:block lg:self-start" data-testid="mini-map">
      <h2 className="mb-2 text-label-caps uppercase text-ink-muted">{title}</h2>
      <ol className="space-y-3 border-l border-hairline">
        {acts.map((act) => {
          const active = act.id === current;
          return (
            <li key={act.id} className={`-ml-px border-l-2 pl-3 transition-colors duration-200 ${active ? "border-cobalt" : "border-transparent"}`}>
              <a href={`#${act.id}`} aria-current={active ? "true" : undefined} className={`block text-body-md font-semibold ${active ? "text-cobalt" : "text-ink-secondary hover:text-ink"}`}>
                <span className="block text-label-caps uppercase text-ink-muted">{act.kicker}</span>
                {act.title}
              </a>
              {active && (
                <ul className="mt-1 space-y-0.5">
                  {act.sections.map((section) => (
                    <li key={section.id}>
                      <a href={`#${section.id}`} className="text-body-sm text-ink-secondary hover:text-cobalt">
                        {section.title}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
