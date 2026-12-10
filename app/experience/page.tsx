"use client";

import Link from "next/link";
import { useNotice } from "@/app/components/NoticeProvider";
import { PAGE_COLUMN, PageShell } from "@/app/components/PageShell";
import { useWorkspaceSummary } from "@/app/components/WorkspaceSummaryProvider";
import { indexableSources } from "@/app/lib/experience/workspace/batch";
import { BATCH, EXPERIENCE_PAGE } from "@/app/lib/experience/workspace/copy";
import { groupSources } from "@/app/lib/experience/workspace/listGroups";
import { BatchStatus, useBatchRun } from "./_components/BatchRun";
import DropZone from "./_components/DropZone";
import ExperienceRow from "./_components/ExperienceRow";
import { IN_PROGRESS_STATUSES, usePolling } from "./_components/usePolling";
import { useStageTransitions } from "./_components/useStageTransitions";
import { Button } from "./_components/ui";

export default function ExperienceListPage() {
  const { sources, status, error, refresh } = useWorkspaceSummary();
  const working = sources.some((source) =>
    IN_PROGRESS_STATUSES.has(source.status),
  );
  usePolling(working, refresh);
  // A file that finishes processing or indexing while the list polls gets one notice with a link to it.
  const notice = useNotice();
  useStageTransitions(status === "ready" ? sources : null, notice);
  const groups = groupSources(sources);
  const batch = useBatchRun(refresh);
  const indexable = indexableSources(sources);
  const indexing = batch.run?.kind === "index";
  // The first row of "Needs you" is the one primary on the page; every other row offers its action as secondary.
  const firstNeedsYou = groups.find((group) => group.id === "needs-you")
    ?.items[0]?.source.id;

  return (
    <PageShell
      title={EXPERIENCE_PAGE.title}
      aside={
        // The six-stage explanation lives on the Help page; the list only links to it, beside the heading.
        <Link
          href="/help#experience"
          className="text-body-md font-semibold text-cobalt hover:text-cobalt-hover hover:underline"
        >
          {EXPERIENCE_PAGE.howItWorks}
        </Link>
      }
    >
      <div className={PAGE_COLUMN}>
        <DropZone batch={batch} />

        <section
          aria-label="Experience files"
          aria-busy={status === "loading"}
          className="mt-6"
        >
          {status === "loading" && sources.length === 0 ? (
            <p className="rounded-panel border border-hairline bg-card p-6 text-body-md text-ink-secondary">
              Loading your files…
            </p>
          ) : status === "error" && sources.length === 0 ? (
            <div
              role="alert"
              className="rounded-panel border border-red-border bg-red-wash p-5"
            >
              <p className="text-body-md text-ink">
                {EXPERIENCE_PAGE.loadError} {error}
              </p>
              <Button className="mt-3" onClick={() => void refresh()}>
                Try again
              </Button>
            </div>
          ) : sources.length === 0 ? (
            <p className="rounded-panel border border-hairline bg-card p-6 text-body-md text-ink-secondary">
              {EXPERIENCE_PAGE.empty}
            </p>
          ) : (
            <>
              {(indexing || (indexable.length >= 2 && !batch.running)) && (
                <div className="mb-4 rounded-panel border border-hairline bg-card p-4">
                  {!indexing && (
                    <Button
                      variant="secondary"
                      onClick={() => void batch.start("index", indexable)}
                    >
                      {BATCH.indexAll(indexable.length)}
                    </Button>
                  )}
                  {indexing && <BatchStatus batch={batch} />}
                </div>
              )}
              {groups.map((group) => (
                <section
                  key={group.id}
                  aria-labelledby={`group-${group.id}`}
                  className="mt-6 first-of-type:mt-3"
                >
                  <div className="flex flex-wrap items-baseline gap-x-3">
                    <h2
                      id={`group-${group.id}`}
                      className="font-heading text-title-sm text-ink"
                    >
                      {group.title}{" "}
                      <span className="tabular-nums text-ink-muted">
                        {group.items.length}
                      </span>
                    </h2>
                    <p className="text-body-sm text-ink-secondary">
                      {group.helper}
                    </p>
                  </div>
                  <ul className="mt-2 space-y-3">
                    {group.items.map(({ source }) => (
                      <ExperienceRow
                        key={source.id}
                        source={source}
                        onChanged={refresh}
                        primary={source.id === firstNeedsYou}
                      />
                    ))}
                  </ul>
                </section>
              ))}
            </>
          )}
        </section>
      </div>
    </PageShell>
  );
}
