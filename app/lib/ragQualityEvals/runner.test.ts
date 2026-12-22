import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { loadRagEvalFixtures } from "./fixtures";
import { renderRagEvalMarkdown } from "./report";
import type { JdFitModelClient } from "../jdFit/generation";
import { createOfflineDependencies } from "./adapters";
import { identityKey } from "./anchors";
import { CEILING_CONTEXT_CHARACTERS, CEILING_EXPERIENCES_PER_REQUIREMENT, ceilingSearch, offlineLibraryLister } from "./ceiling";
import { buildOfflineCorpusIndex } from "./corpusIndex";
import { observeFixture, runOfflineRagEval } from "./runner";

describe("rag-eval deterministic runner", () => {
  it("produces byte-identical reports for identical fixtures and versions", async () => {
    const first = await runOfflineRagEval(loadRagEvalFixtures());
    const second = await runOfflineRagEval(loadRagEvalFixtures());
    const reversed = await runOfflineRagEval(loadRagEvalFixtures().reverse());
    assert.equal(JSON.stringify(first), JSON.stringify(second));
    assert.equal(JSON.stringify(first), JSON.stringify(reversed), "fixture input order does not change the report");
    assert.equal(renderRagEvalMarkdown(first), renderRagEvalMarkdown(second));
  });

  it("runs every fixture in stable fixture-ID order through evaluateJobDescription", async () => {
    const report = await runOfflineRagEval(loadRagEvalFixtures());
    const ids = report.fixtures.map((fixture) => fixture.fixture_id);
    assert.deepEqual(ids, [...ids].sort());
    assert.equal(report.status, "pass");
    assert.ok(report.fixtures.every((fixture) => fixture.jd_fit.status === "evaluated"));
  });

  it("changes the run ID when a fixture changes", async () => {
    const fixtures = loadRagEvalFixtures();
    const base = await runOfflineRagEval(fixtures);
    fixtures[0].thresholds.offline.gap_visibility = 0.9;
    const edited = await runOfflineRagEval(fixtures);
    assert.notEqual(base.run_id, edited.run_id);
  });
});

describe("rag-eval ceiling runs", () => {
  it("labels ceiling reports and gives the judge the whole library", async () => {
    const fixtures = loadRagEvalFixtures().filter((fixture) => fixture.fixture_id === "distractor-heavy");
    const normal = await runOfflineRagEval(fixtures);
    const ceiling = await runOfflineRagEval(fixtures, { ceiling: true });
    assert.equal(normal.ceiling, false);
    assert.equal(ceiling.ceiling, true);
    assert.match(renderRagEvalMarkdown(ceiling), /ceiling run/);
    assert.doesNotMatch(renderRagEvalMarkdown(normal), /ceiling run/);
    assert.equal(ceiling.fixtures[0].measures.reached_judge.value, 1);
    assert.deepEqual(ceiling.versions, normal.versions);
  });

  it("sends the judge the same grouped report prompt in ceiling and normal runs", async () => {
    const fixtures = loadRagEvalFixtures().filter((fixture) => fixture.fixture_id === "distractor-heavy");
    const index = buildOfflineCorpusIndex(fixtures);
    const corpus = index.fixtures[0];
    const activeExport = index.revisions.get(identityKey(corpus.active))!.export;
    const reportPrompt = async (ceiling: boolean) => {
      const deps = createOfflineDependencies(corpus, activeExport);
      const prompts: string[] = [];
      const client: JdFitModelClient = {
        models: {
          generateContent: (request) => {
            prompts.push(request.contents);
            return deps.client.models.generateContent(request);
          },
        },
      };
      await observeFixture(corpus, {
        ...deps,
        client,
        ...(ceiling
          ? {
              search: ceilingSearch(offlineLibraryLister([{ corpus, activeExport }])),
              contextCharacters: CEILING_CONTEXT_CHARACTERS,
              experiencesPerRequirement: CEILING_EXPERIENCES_PER_REQUIREMENT,
            }
          : {}),
      });
      return prompts.filter((prompt) => prompt.includes("TASK_VERSION: jd-fit-report")).at(-1)!;
    };
    const evidenceOf = (prompt: string) =>
      JSON.parse(prompt.slice(prompt.indexOf("BEGIN_EVIDENCE_JSON\n") + "BEGIN_EVIDENCE_JSON\n".length, prompt.indexOf("\nEND_EVIDENCE_JSON"))) as Array<{
        experience: string;
        passages: Array<{ handle: string }>;
      }>;
    const normal = await reportPrompt(false);
    const ceiling = await reportPrompt(true);
    for (const prompt of [normal, ceiling]) {
      assert.match(prompt, /TASK_VERSION: jd-fit-report-v3/);
      assert.ok(evidenceOf(prompt).every((group) => /^X\d+$/.test(group.experience) && group.passages.length > 0));
    }
    const library = await offlineLibraryLister([{ corpus, activeExport }])();
    assert.equal(
      evidenceOf(ceiling).reduce((count, group) => count + group.passages.length, 0),
      library.length,
      "the ceiling judge sees every library passage, grouped by experience",
    );
  });
});

describe("rag-eval offline investigations", () => {
  const platform = () => loadRagEvalFixtures().filter((fixture) => fixture.fixture_id === "investigate-platform");

  it("runs the scripted investigation to its outcome, identically each time", async () => {
    let histories: unknown;
    const run = () =>
      runOfflineRagEval(platform(), {
        onRaw: (raw) => {
          histories = raw.fixtures[0].observation.investigation_histories;
        },
      });
    const first = await run();
    const firstHistories = JSON.stringify(histories);
    const second = await run();
    assert.equal(JSON.stringify(first), JSON.stringify(second));
    assert.equal(firstHistories, JSON.stringify(histories));

    assert.equal(first.status, "pass");
    assert.deepEqual(first.investigation, first.groups.investigation?.investigation);
    assert.equal(first.investigation.lowered, 1);
    assert.equal(first.investigation.toward_expected, 1);
    assert.equal(first.investigation.away_from_expected, 0);
    assert.equal(first.investigation.kept_first_pass, 0);
    assert.equal(first.investigation.tool_calls, 2);
    assert.match(renderRagEvalMarkdown(first), /Harness checks: the turns are scripted/);

    // The saved history explains the change: every lookup, its result and the submission.
    assert.match(firstHistories, /read_experience/);
    assert.match(firstHistories, /never part of the monolith/);
    assert.match(firstHistories, /submit_assessment/);
  });

  it("keeps the investigator off for fixtures without a script, with zero counts and cost still reported", async () => {
    const report = await runOfflineRagEval(loadRagEvalFixtures().filter((fixture) => fixture.fixture_id === "partial-match"));
    assert.ok(Object.values(report.investigation).every((value) => value === 0));
    assert.equal(report.versions.jd_fit?.investigation, null);
    assert.equal(report.usage.total.model_calls, 2);
  });
});
