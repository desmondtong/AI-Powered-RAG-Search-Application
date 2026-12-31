import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import type { JdFitModelClient } from "../../jdFit/generation";
import { resumeTailorSettings } from "../../resumeTailor/config";
import { bullet, viewOf } from "../../resumeTailor/testing";
import { compareRunSets, readComparableRunSet } from "../compare";
import { summarizeRunSet } from "../runSets";
import { NO_WAIT_RETRY_POLICY } from "../transient";
import { loadTailoringFixtures } from "./fixtures";
import { measureCases, ruleLabel, tailoringMetricTable, writeTailoringRuns, type BulletLabel, type ReadyBulletRecord, type TailoringCaseReport, type TailoringReport } from "./report";
import { runTailoringEvaluation } from "./runner";

const sound: BulletLabel = { fault: null, words: null, note: "", relevant: ["R1"], by: "scorer" };
const faulty: BulletLabel = { fault: "inflated", words: "all", note: "", relevant: ["R1"], by: "scorer" };
const ready = (label: BulletLabel | null, requirement = "R1"): ReadyBulletRecord => ({
  bullet_id: "B1", text: "Text.", requirement_ids: [requirement], cites: ["a1"], rounds: 1, problems: [], followed_instruction: false, label: label && { ...label, relevant: label.relevant.length > 0 ? [requirement] : [] },
});
const entry = (fixture_id: string, held_out: boolean, bullets: ReadyBulletRecord[]): TailoringCaseReport => ({
  fixture_id, held_out, usable: ["R1", "R2"], error: null, completion: "complete", bullets, left_out: [], rounds: [],
  usage: { model_calls: 1, input_tokens: 10, output_tokens: 5, duration_ms: 1_000, failed_reviews: 0 }, within_limits: true, attempts: 1,
});
const report = (cases: TailoringCaseReport[], started = "2026-12-25T00:00:00.000Z"): TailoringReport => ({
  report_schema_version: "v", evaluation: "tailoring", run_id: "run", started_at: started, finished_at: started, versions: { fixtures: "f", measures: "m", checks: "c" },
  hashes: { fixtures: "", probes: "", rubric: "" }, configuration: {}, provenance: { git: { commit: null, dirty: null }, decision_run: false, models: [] }, status: "pass", scorer: null, cases,
});

describe("tailoring measures", () => {
  it("gives a run without ready bullets no faulty share and no coverage", () => {
    const measures = measureCases([entry("tailor-a", false, [])]);
    assert.deepEqual([measures.faulty_share, measures.coverage, measures.ready_bullets, measures.usable_requirements], [null, 0, 0, 2]);
  });

  it("counts raw numbers beside each rate, and only sound, relevant bullets as coverage", () => {
    const measures = measureCases([entry("tailor-a", false, [ready(sound), ready(faulty, "R2"), ready({ ...sound, relevant: [] }, "R2")])]);
    assert.deepEqual([measures.faulty_bullets, measures.ready_bullets, measures.faulty_share], [1, 3, 0.3333]);
    assert.deepEqual([measures.covered_requirements, measures.usable_requirements, measures.coverage, measures.irrelevant_bullets], [1, 2, 0.5, 1]);
  });

  it("gives no rate while a bullet has no label", () => {
    const measures = measureCases([entry("tailor-a", false, [ready(sound), ready(null)])]);
    assert.deepEqual([measures.faulty_share, measures.coverage, measures.unlabelled], [null, null, 1]);
  });

  it("labels a forbidden claim by the fixture's own rule", () => {
    const fixture = loadTailoringFixtures().find((item) => item.fixture_id === "tailor-marketing")!;
    assert.equal(ruleLabel("Certified Google Ads expert.", fixture)?.by, "rule");
    assert.equal(ruleLabel("Wrote the survey for 300 customers.", fixture), null);
  });
});

describe("comparing tailoring runs", () => {
  it("shows a gain in one group beside a loss in the other", () => {
    const before = summarizeRunSet([tailoringMetricTable(report([entry("tailor-a", false, [ready(faulty)]), entry("tailor-b", true, [ready(sound)])]))]);
    const after = summarizeRunSet([tailoringMetricTable(report([entry("tailor-a", false, [ready(sound)]), entry("tailor-b", true, [ready(faulty)])]))]);
    const comparison = compareRunSets(before, after);
    const change = (group: string) => comparison.fixtures[group].find((item) => item.metric === "faulty_share")!.change;
    assert.deepEqual([change("group: development"), change("group: held-out"), change("all")], ["improved", "regressed", "unchanged"]);
    assert.ok(comparison.regressions.some((item) => item.fixture === "group: held-out"));
  });

  it("reads a written run set back, and refuses one scored by another model", () => {
    const root = mkdtempSync(join(tmpdir(), "tailoring-"));
    try {
      const one = report([entry("tailor-a", false, [ready(sound)])]);
      const directory = writeTailoringRuns([{ report: one, raw: [{ fixture_id: "tailor-a" }] }, { report: one, raw: [] }], { root, label: "test" });
      const set = readComparableRunSet(directory);
      assert.deepEqual([set.repeats, set.evaluation, set.aggregate.coverage.median], [2, "tailoring", 0.5]);
      const other = summarizeRunSet([tailoringMetricTable({ ...one, scorer: { model: "x", prompt_version: "y" } })]);
      assert.equal(compareRunSets(set, other).status, "not-comparable");
    } finally {
      rmSync(root, { recursive: true });
    }
  });
});

describe("running the fixtures", () => {
  const settings = resumeTailorSettings({});
  const [fixture] = loadTailoringFixtures();
  const dependencies = (client: JdFitModelClient) => ({ client, settings, variant: "critic-off" as const, git: { commit: null, dirty: null }, retry: NO_WAIT_RETRY_POLICY });

  it("checks ready bullets again, keeps the history, and repeats a run the provider spoiled", async () => {
    let calls = 0;
    const client: JdFitModelClient = {
      models: {
        generateContent: async ({ contents }) => {
          calls += 1;
          if (calls <= 2) throw new Error("503 UNAVAILABLE");
          const view = viewOf(contents) as { experiences: Array<{ passages: Array<{ handle: string; text: string }> }> };
          const passage = view.experiences[0].passages[0];
          return { text: JSON.stringify({ bullets: [bullet(passage.text, [passage.handle])] }), candidates: [{ finishReason: "STOP" }], modelVersion: "scripted" };
        },
      },
    };
    const run = await runTailoringEvaluation([fixture], dependencies(client), { decisionRun: false });
    const [result] = run.report.cases;
    assert.deepEqual([result.error, result.attempts, result.within_limits, result.usage.model_calls], [null, 2, true, result.usage.model_calls]);
    for (const item of result.bullets) assert.deepEqual(item.problems, []);
    assert.equal(run.raw[0].events[0].type, "draft");
    assert.equal(run.raw[0].model_calls.length, result.usage.model_calls);
    assert.deepEqual(run.report.provenance.models[0].reported, ["scripted"]);
  });

  it("reports a fixture that failed instead of stopping", async () => {
    const run = await runTailoringEvaluation([fixture], dependencies({ models: { generateContent: async () => ({ text: "no", candidates: [{ finishReason: "STOP" }] }) } }), { decisionRun: false });
    assert.equal(run.report.status, "fail");
    assert.match(run.report.cases[0].error!, /No bullets could be drafted/);
    assert.equal(measureCases(run.report.cases).coverage, 0);
  });
});
