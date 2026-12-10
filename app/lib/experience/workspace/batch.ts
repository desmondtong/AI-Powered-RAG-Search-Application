import { readApiErrorMessage } from "./types";

/**
 * Batch work on the Experience list (design D8, F17): "Process all" after a batch upload and "Index all approved".
 * Files run one at a time through the existing endpoints; Stop lets the current step finish and starts nothing else.
 * Pure apart from the injected `fetch`, so the queue logic is unit-tested with fakes.
 */
export type BatchKind = "process" | "index";
export type BatchStepState =
  | "waiting"
  | "extracting"
  | "parsing"
  | "indexing"
  | "done"
  | "failed"
  | "not-started";

export interface BatchEntry {
  id: string;
  name: string;
  /** For indexing: the approved revision to index. */
  revisionId?: string | null;
  state: BatchStepState;
  message?: string;
}

export type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;

type StepResult = { ok: true } | { ok: false; message: string };

async function post(
  fetcher: Fetcher,
  url: string,
  body?: unknown,
): Promise<{ response: Response; data: unknown }> {
  const response = await fetcher(url, {
    method: "POST",
    ...(body === undefined
      ? {}
      : {
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        }),
  });
  return { response, data: await response.json().catch(() => null) };
}

/** Extract, confirm the source is `extracted`, then parse: the file page's chain, without the page. */
export async function processSource(
  id: string,
  fetcher: Fetcher,
  onState: (state: BatchStepState) => void,
): Promise<StepResult> {
  const base = `/api/experiences/${encodeURIComponent(id)}`;
  try {
    onState("extracting");
    const extracted = await post(fetcher, `${base}/extract`);
    if (!extracted.response.ok)
      return {
        ok: false,
        message: readApiErrorMessage(extracted.data, "Extraction failed."),
      };
    const detail = await fetcher(base).then((response) =>
      response.json().catch(() => null),
    );
    if (
      (detail as { source?: { status?: string } } | null)?.source?.status !==
      "extracted"
    ) {
      return {
        ok: false,
        message: "Extraction did not finish. Open the file to continue.",
      };
    }
    onState("parsing");
    const parsed = await post(fetcher, `${base}/parse`);
    if (!parsed.response.ok)
      return {
        ok: false,
        message: readApiErrorMessage(parsed.data, "Parsing failed."),
      };
    return { ok: true };
  } catch {
    return {
      ok: false,
      message:
        "The request did not reach the server. Open the file to continue.",
    };
  }
}

/** The existing index sequence for one revision: repeat while the server asks for more, stop on no progress. */
export async function indexSource(
  id: string,
  revisionId: string,
  fetcher: Fetcher,
  onState: (state: BatchStepState) => void,
): Promise<StepResult> {
  onState("indexing");
  let lastRemaining: number | null = null;
  try {
    while (true) {
      const { response, data } = await post(
        fetcher,
        `/api/experiences/${encodeURIComponent(id)}/index`,
        { revision_id: revisionId },
      );
      if (!response.ok)
        return {
          ok: false,
          message: readApiErrorMessage(data, "Indexing failed."),
        };
      const body = data as {
        status?: string;
        next_action?: string;
        progress?: { remaining_chunks?: number };
      } | null;
      if (body?.status === "indexing" && body.next_action === "index") {
        const remaining =
          typeof body.progress?.remaining_chunks === "number"
            ? body.progress.remaining_chunks
            : null;
        if (remaining !== null && remaining === lastRemaining)
          return {
            ok: false,
            message:
              "Indexing stopped making progress. Open the file to continue.",
          };
        lastRemaining = remaining;
        continue;
      }
      return body?.status === "indexed"
        ? { ok: true }
        : {
            ok: false,
            message: "Indexing did not finish. Open the file to continue.",
          };
    }
  } catch {
    return {
      ok: false,
      message:
        "The request did not reach the server. Open the file to continue.",
    };
  }
}

/**
 * Runs `step` for each entry in order and reports every state change. When `stopped()` turns true, the running step
 * finishes and every later entry is marked "not-started". Returns the final entries.
 */
export async function runBatch(
  entries: readonly BatchEntry[],
  step: (
    entry: BatchEntry,
    onState: (state: BatchStepState) => void,
  ) => Promise<StepResult>,
  {
    stopped,
    onUpdate,
  }: { stopped: () => boolean; onUpdate: (entries: BatchEntry[]) => void },
): Promise<BatchEntry[]> {
  const list: BatchEntry[] = entries.map((entry) => ({
    ...entry,
    state: "waiting",
    message: undefined,
  }));
  const set = (index: number, patch: Partial<BatchEntry>) => {
    list[index] = { ...list[index], ...patch };
    onUpdate([...list]);
  };
  onUpdate([...list]);
  for (let index = 0; index < list.length; index += 1) {
    if (stopped()) {
      for (let rest = index; rest < list.length; rest += 1)
        set(rest, { state: "not-started" });
      break;
    }
    const result = await step(list[index], (state) => set(index, { state }));
    set(
      index,
      result.ok
        ? { state: "done" }
        : { state: "failed", message: result.message },
    );
  }
  return list;
}

/** Approved files not yet indexed, for "Index all approved". */
export function indexableSources<
  T extends {
    id: string;
    file_name: string;
    status: string;
    latest_approved_revision_id?: string | null;
    actions?: string[];
  },
>(sources: readonly T[]): BatchEntry[] {
  return sources
    .filter(
      (source) =>
        source.status === "approved" &&
        source.latest_approved_revision_id &&
        (source.actions ?? []).includes("index"),
    )
    .map((source) => ({
      id: source.id,
      name: source.file_name,
      revisionId: source.latest_approved_revision_id,
      state: "waiting",
    }));
}
