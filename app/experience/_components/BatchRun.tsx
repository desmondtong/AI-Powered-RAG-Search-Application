"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useLeaveGuard } from "@/app/components/LeaveGuardProvider";
import { useNotice } from "@/app/components/NoticeProvider";
import {
  indexSource,
  processSource,
  runBatch,
  type BatchEntry,
  type BatchKind,
  type BatchStepState,
} from "@/app/lib/experience/workspace/batch";
import { BATCH, LEAVE_GUARD } from "@/app/lib/experience/workspace/copy";
import ConfirmInline from "./ConfirmInline";
import { Button } from "./ui";

const TONE: Record<BatchStepState, string> = {
  waiting: "text-ink-secondary",
  extracting: "text-cobalt",
  parsing: "text-cobalt",
  indexing: "text-cobalt",
  done: "text-green",
  failed: "text-red",
  "not-started": "text-ink-secondary",
};

/**
 * One file at a time through the existing endpoints, with Stop and the leave guard while it runs (F17). `refresh` is
 * called after each file so the list below follows along.
 */
export function useBatchRun(refresh: () => Promise<unknown>) {
  const notice = useNotice();
  const { register } = useLeaveGuard();
  const [run, setRun] = useState<{
    kind: BatchKind;
    entries: BatchEntry[];
  } | null>(null);
  const [running, setRunning] = useState(false);
  const [stopping, setStopping] = useState(false);
  const stop = useRef(false);
  const runningRef = useRef(false);

  useEffect(
    () =>
      register({
        isDirty: () => runningRef.current,
        reason: () => "batch",
        save: async () => true,
      }),
    [register],
  );
  useEffect(() => {
    if (!running) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [running]);

  const start = useCallback(
    async (kind: BatchKind, entries: BatchEntry[]) => {
      if (runningRef.current || entries.length === 0) return;
      runningRef.current = true;
      stop.current = false;
      setRunning(true);
      setStopping(false);
      const fetcher = (input: string, init?: RequestInit) => fetch(input, init);
      const final = await runBatch(
        entries,
        async (entry, onState) => {
          const result =
            kind === "process"
              ? await processSource(entry.id, fetcher, onState)
              : await indexSource(
                  entry.id,
                  entry.revisionId ?? "",
                  fetcher,
                  onState,
                );
          void refresh();
          return result;
        },
        {
          stopped: () => stop.current,
          onUpdate: (list) => setRun({ kind, entries: list }),
        },
      );
      runningRef.current = false;
      setRunning(false);
      setStopping(false);
      const done = final.filter((entry) => entry.state === "done").length;
      if (done > 0)
        notice.success(
          kind === "process"
            ? BATCH.processDone(done, final.length)
            : BATCH.indexDone(done, final.length),
        );
    },
    [notice, refresh],
  );

  const requestStop = useCallback(() => {
    stop.current = true;
    setStopping(true);
  }, []);

  return { run, running, stopping, start, stop: requestStop };
}

/** Per-file progress, Stop while running, and the leave confirmation when a link is chosen mid-run. */
export function BatchStatus({
  batch,
}: {
  batch: ReturnType<typeof useBatchRun>;
}) {
  const { pending, pendingReason, resolve } = useLeaveGuard();
  if (!batch.run) return null;
  return (
    <section
      aria-label={
        batch.run.kind === "process" ? BATCH.processTitle : BATCH.indexTitle
      }
      className="mt-4 border-t border-hairline pt-3"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-label-md font-semibold text-ink-secondary">
          {batch.run.kind === "process" ? BATCH.processTitle : BATCH.indexTitle}
        </h3>
        {batch.running && (
          <Button
            variant="secondary"
            className="min-h-8 px-3 py-1"
            onClick={batch.stop}
            disabled={batch.stopping}
          >
            {batch.stopping ? BATCH.stopping : BATCH.stop}
          </Button>
        )}
      </div>
      <ul aria-live="polite" className="mt-1 divide-y divide-hairline">
        {batch.run.entries.map((entry) => (
          <li
            key={entry.id}
            className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2 text-body-md"
          >
            <span className="min-w-0 flex-1 truncate text-ink">
              {entry.name}
            </span>
            <span className={`text-body-sm font-semibold ${TONE[entry.state]}`}>
              {BATCH.state[entry.state]}
            </span>
            {!batch.running && (
              <Link
                href={`/experience/${entry.id}`}
                className="text-body-sm font-semibold text-cobalt hover:underline"
              >
                Open
              </Link>
            )}
            {entry.message && (
              <span className="basis-full text-body-sm text-red">
                {entry.message}
              </span>
            )}
          </li>
        ))}
      </ul>
      {pending && pendingReason === "batch" && (
        <div className="mt-3">
          <ConfirmInline
            tone="caution"
            title={BATCH.leaveTitle}
            body={BATCH.leaveBody}
            confirmLabel={BATCH.leave}
            cancelLabel={LEAVE_GUARD.stay}
            onConfirm={() => {
              batch.stop();
              void resolve("leave");
            }}
            onCancel={() => void resolve("stay")}
          />
        </div>
      )}
    </section>
  );
}
