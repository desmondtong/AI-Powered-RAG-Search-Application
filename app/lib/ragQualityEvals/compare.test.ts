import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { writeRunDirectory, type RawRun } from "./artifacts";
import { compareMetric, compareRunSets, readComparableRunSet, renderComparisonMarkdown } from "./compare";
import { loadRagEvalFixtures } from "./fixtures";
import { runOfflineRagEval } from "./runner";
import { metricRange, ragEvalMetricTable, summarizeRunSet, type MetricTable } from "./runSets";

const GIT = { commit: "0123456789abcdef0123456789abcdef01234567", dirty: false };

async function baseTable() {
  return ragEvalMetricTable(await runOfflineRagEval(loadRagEvalFixtures(), { git: GIT }));
}

function withValues(table: MetricTable, fixture: string, values: Record<string, number>): MetricTable {
  return { ...table, fixtures: { ...table.fixtures, [fixture]: { ...table.fixtures[fixture], ...values } } };
}

describe("rag-eval run comparison", () => {
  it("applies the pass rule per direction", () => {
    const baseline = metricRange([0.8, 0.9, 1]);
    assert.equal(compareMetric("retrieval_recall", "higher-is-better", baseline, metricRange([0.7, 0.75, 0.8])).change, "regressed");
    assert.equal(compareMetric("retrieval_recall", "higher-is-better", baseline, metricRange([0.8, 0.85, 0.9])).change, "unchanged");
    assert.equal(compareMetric("missed_content", "lower-is-better", metricRange([3, 4, 5]), metricRange([1, 1, 2])).change, "improved");
    assert.equal(compareMetric("missed_content", "lower-is-better", metricRange([3, 4, 5]), metricRange([6, 6, 7])).flagged, true);
    assert.equal(compareMetric("gap_check_used", "informational", metricRange([0]), metricRange([1])).flagged, false);
  });

  it("flags a regression on one fixture even when another metric improves", async () => {
    const table = await baseTable();
    const baseline = summarizeRunSet([0.9, 1, 0.95].map((value) => withValues(table, "strong-match", { retrieval_recall: value, requirement_recall: 0.5 })), "baseline");
    const candidate = summarizeRunSet([0.5, 0.6, 0.55].map((value) => withValues(table, "strong-match", { retrieval_recall: value, requirement_recall: 1 })), "candidate");
    const comparison = compareRunSets(baseline, candidate);
    assert.equal(comparison.status, "compared");
    const strong = comparison.fixtures["strong-match"];
    assert.equal(strong.find((entry) => entry.metric === "requirement_recall")!.change, "improved");
    assert.equal(strong.find((entry) => entry.metric === "retrieval_recall")!.change, "regressed");
    assert.deepEqual(comparison.regressions.map((entry) => `${entry.fixture}/${entry.metric}`), ["strong-match/retrieval_recall"]);
    assert.match(renderComparisonMarkdown(comparison), /1 regression\(s\) flagged[\s\S]*retrieval_recall for strong-match went from 0\.90 \/ 0\.95 \/ 1 to 0\.50 \/ 0\.55 \/ 0\.60/);
  });

  it("compares stage measures and label agreement, including a ceiling run against a normal one", async () => {
    const table = await baseTable();
    assert.equal(table.directions.label_agreement, "higher-is-better");
    assert.equal(table.fixtures["strong-match"].reached_judge, 1);
    const baseline = summarizeRunSet([0.6, 0.7, 0.6].map((value) => withValues(table, "strong-match", { label_agreement: value })), "baseline");
    const ceilingTable = { ...table, configuration: { ...table.configuration, ceiling: true } };
    const ceiling = summarizeRunSet([1, 1, 0.9].map((value) => withValues(ceilingTable, "strong-match", { label_agreement: value })), "ceiling");
    const comparison = compareRunSets(baseline, ceiling);
    assert.equal(comparison.status, "compared");
    assert.equal(comparison.fixtures["strong-match"].find((entry) => entry.metric === "label_agreement")!.change, "improved");
  });

  it("shows a gain on investigation fixtures and flags the drop on existing ones", async () => {
    const table = await baseTable();
    assert.deepEqual(Object.keys(table.groups!), ["existing", "investigation", "held-out", "interview"]);
    const agreement = (existing: number, investigation: number): MetricTable => ({
      ...table,
      groups: {
        ...table.groups,
        existing: { ...table.groups!.existing, label_agreement: existing },
        investigation: { ...table.groups!.investigation, label_agreement: investigation, model_calls: investigation * 10 },
      },
    });
    const baseline = summarizeRunSet([agreement(1, 0.5), agreement(0.97, 0.6), agreement(1, 0.5)], "baseline");
    const candidate = summarizeRunSet([agreement(0.9, 0.8), agreement(0.9, 0.9), agreement(0.93, 0.8)], "candidate");
    const comparison = compareRunSets(baseline, candidate);
    const changeOf = (group: string, metric: string) => comparison.fixtures[`group: ${group}`].find((entry) => entry.metric === metric)!.change;
    assert.equal(changeOf("investigation", "label_agreement"), "improved");
    assert.equal(changeOf("existing", "label_agreement"), "regressed");
    assert.equal(changeOf("held-out", "label_agreement"), "unchanged");
    assert.equal(changeOf("investigation", "model_calls"), "informational", "a costlier candidate is shown, not flagged");
    assert.deepEqual(comparison.regressions.map((entry) => `${entry.fixture}/${entry.metric}`), ["group: existing/label_agreement"]);
    assert.match(renderComparisonMarkdown(comparison), /\| group: investigation \| label_agreement \| 0\.50 \/ 0\.50 \/ 0\.60 \| 0\.80 \/ 0\.80 \/ 0\.90 \| ▲ \|/);
  });

  it("reports runs with different fixture versions as not comparable, with no deltas", async () => {
    const table = await baseTable();
    const other = { ...table, comparability: { ...table.comparability, fixture_schema: "rag-eval-fixture-v0" } };
    const comparison = compareRunSets(summarizeRunSet([table]), summarizeRunSet([other]));
    assert.equal(comparison.status, "not-comparable");
    assert.deepEqual(comparison.fixtures, {});
    assert.deepEqual(comparison.regressions, []);
    assert.match(renderComparisonMarkdown(comparison), /Not comparable\.\*\* Different fixture_schema versions/);
  });

  it("reads a retained run directory as a comparable run set", async () => {
    let raw: RawRun | null = null;
    const report = await runOfflineRagEval(loadRagEvalFixtures(), { git: GIT, onRaw: (value) => (raw = value) });
    const root = mkdtempSync(join(tmpdir(), "rag-eval-compare-"));
    try {
      const directory = writeRunDirectory({ report, raw: raw as unknown as RawRun, root, label: "baseline" });
      const set = readComparableRunSet(directory);
      assert.equal(set.repeats, 1);
      assert.equal(compareRunSets(set, set).regressions.length, 0);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
