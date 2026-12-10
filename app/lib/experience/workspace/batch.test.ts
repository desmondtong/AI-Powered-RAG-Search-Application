import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  indexSource,
  indexableSources,
  processSource,
  runBatch,
  type BatchEntry,
  type Fetcher,
} from "./batch";

function fake(
  routes: Record<string, Array<{ status?: number; json: unknown }>>,
): { fetcher: Fetcher; calls: string[] } {
  const calls: string[] = [];
  const fetcher: Fetcher = async (url, init) => {
    const key = `${init?.method ?? "GET"} ${url}`;
    calls.push(key);
    const next = routes[key]?.shift();
    if (!next) throw new Error(`unexpected ${key}`);
    return new Response(JSON.stringify(next.json), {
      status: next.status ?? 200,
    });
  };
  return { fetcher, calls };
}

describe("batch processing (F17)", () => {
  it("extracts, confirms, then parses one file", async () => {
    const { fetcher, calls } = fake({
      "POST /api/experiences/a/extract": [{ json: {} }],
      "GET /api/experiences/a": [{ json: { source: { status: "extracted" } } }],
      "POST /api/experiences/a/parse": [{ json: {} }],
    });
    const states: string[] = [];
    assert.deepEqual(
      await processSource("a", fetcher, (state) => states.push(state)),
      { ok: true },
    );
    assert.deepEqual(calls, [
      "POST /api/experiences/a/extract",
      "GET /api/experiences/a",
      "POST /api/experiences/a/parse",
    ]);
    assert.deepEqual(states, ["extracting", "parsing"]);
  });

  it("does not parse when extraction did not finish", async () => {
    const { fetcher, calls } = fake({
      "POST /api/experiences/a/extract": [{ json: {} }],
      "GET /api/experiences/a": [
        { json: { source: { status: "extracting" } } },
      ],
    });
    const result = await processSource("a", fetcher, () => {});
    assert.equal(result.ok, false);
    assert.equal(calls.length, 2);
  });

  it("indexes until the server says indexed, and stops when progress stalls", async () => {
    const more = {
      json: {
        status: "indexing",
        next_action: "index",
        progress: { remaining_chunks: 3 },
      },
    };
    const { fetcher } = fake({
      "POST /api/experiences/a/index": [
        {
          json: {
            status: "indexing",
            next_action: "index",
            progress: { remaining_chunks: 5 },
          },
        },
        more,
        { json: { status: "indexed" } },
      ],
      "POST /api/experiences/b/index": [more, { ...more }],
    });
    assert.deepEqual(await indexSource("a", "r1", fetcher, () => {}), {
      ok: true,
    });
    assert.equal((await indexSource("b", "r2", fetcher, () => {})).ok, false);
  });

  it("runs files in order and leaves later files untouched after Stop", async () => {
    const entries: BatchEntry[] = ["a", "b", "c"].map((id) => ({
      id,
      name: `${id}.docx`,
      state: "waiting",
    }));
    let stop = false;
    const ran: string[] = [];
    const snapshots: BatchEntry[][] = [];
    const final = await runBatch(
      entries,
      async (entry, onState) => {
        ran.push(entry.id);
        onState("extracting");
        if (entry.id === "a") stop = true; // Stop pressed while the first file runs.
        return { ok: true };
      },
      { stopped: () => stop, onUpdate: (list) => snapshots.push(list) },
    );
    assert.deepEqual(
      ran,
      ["a"],
      "the running file finishes, no later file starts",
    );
    assert.deepEqual(
      final.map((entry) => entry.state),
      ["done", "not-started", "not-started"],
    );
    assert.ok(
      snapshots.some((list) => list[0].state === "extracting"),
      "progress is reported per file",
    );
  });

  it("records a failure and carries on with the next file", async () => {
    const entries: BatchEntry[] = ["a", "b"].map((id) => ({
      id,
      name: id,
      state: "waiting",
    }));
    const final = await runBatch(
      entries,
      async (entry) =>
        entry.id === "a"
          ? { ok: false, message: "Parsing failed." }
          : { ok: true },
      {
        stopped: () => false,
        onUpdate: () => {},
      },
    );
    assert.deepEqual(
      final.map((entry) => [entry.state, entry.message ?? null]),
      [
        ["failed", "Parsing failed."],
        ["done", null],
      ],
    );
  });

  it("offers Index all approved only for approved files the API lets index", () => {
    const list = indexableSources([
      {
        id: "a",
        file_name: "a",
        status: "approved",
        latest_approved_revision_id: "r1",
        actions: ["index"],
      },
      {
        id: "b",
        file_name: "b",
        status: "approved",
        latest_approved_revision_id: "r2",
        actions: [],
      },
      {
        id: "c",
        file_name: "c",
        status: "indexed",
        latest_approved_revision_id: "r3",
        actions: ["index"],
      },
    ]);
    assert.deepEqual(
      list.map((entry) => [entry.id, entry.revisionId]),
      [["a", "r1"]],
    );
  });
});
