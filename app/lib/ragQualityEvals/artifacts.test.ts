import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { readRunDirectory, rescoreRun, runDirectoryName, writeRunDirectory, type RawRun } from "./artifacts";
import { loadRagEvalFixtures } from "./fixtures";
import { runOfflineRagEval } from "./runner";

const GIT = { commit: "0123456789abcdef0123456789abcdef01234567", dirty: false };

async function offlineRun() {
  let raw: RawRun | null = null;
  const report = await runOfflineRagEval(loadRagEvalFixtures(), { git: GIT, onRaw: (value) => (raw = value) });
  assert.ok(raw, "the runner hands over raw outputs");
  return { report, raw: raw as RawRun };
}

describe("rag-eval run directories", () => {
  it("names a run directory by UTC start time, type and label", () => {
    assert.equal(runDirectoryName({ started_at: "2026-12-01T09:05:00.000Z", mode: "live" }, "Baseline B"), "20261201-0905-live-baseline-b");
    assert.equal(runDirectoryName({ started_at: "2026-12-01T09:05:00.000Z", mode: "offline" }), "20261201-0905-offline-adhoc");
  });

  it("captures every fixture's observation and model answers", async () => {
    const { report, raw } = await offlineRun();
    assert.equal(raw.mode, "offline");
    assert.deepEqual(raw.fixtures.map((record) => record.fixture_id), report.fixtures.map((fixture) => fixture.fixture_id));
    assert.equal(raw.corpus.length, report.fixtures.length);
    const answered = raw.fixtures.filter((record) => record.model_calls.length > 0);
    assert.ok(answered.length > 0);
    assert.ok(answered.every((record) => record.model_calls.every((call) => typeof call.text === "string")));
  });

  it("writes report.json, report.md and raw/, and re-scores the run from raw/ without any model call", async () => {
    const { report, raw } = await offlineRun();
    const root = mkdtempSync(join(tmpdir(), "rag-eval-runs-"));
    try {
      const directory = writeRunDirectory({ report, raw, root, label: "test" });
      assert.ok(existsSync(join(directory, "report.json")));
      assert.ok(existsSync(join(directory, "report.md")));
      const rawFiles = readdirSync(join(directory, "raw")).sort();
      assert.ok(rawFiles.includes("corpus.json"));
      assert.equal(rawFiles.filter((name) => name.startsWith("fixture-")).length, report.fixtures.length);

      const loaded = readRunDirectory(directory);
      const rescored = rescoreRun(loaded.report, loaded.raw);
      assert.deepEqual(rescored, JSON.parse(JSON.stringify(report)));
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
