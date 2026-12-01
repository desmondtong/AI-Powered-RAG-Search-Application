import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ExperienceServiceClient } from "../experience/apiService";
import type { JdFitModelClient } from "../jdFit/generation";
import { RagEvalConfigurationError } from "./adapters";
import { loadRagEvalFixtures } from "./fixtures";
import { defaultLiveReadPort, runLiveRagEval } from "./live";
import { ModelCallRecorder, checkPinnedModels, isMovingModelAlias, readGitProvenance, recordingModelClient } from "./provenance";
import { renderRagEvalMarkdown } from "./report";
import { runOfflineRagEval } from "./runner";
import { TEST_PROJECT_REF, liveCorpusHarness, scriptedLiveDependencies } from "./testSupport";

const COMMIT = "0123456789abcdef0123456789abcdef01234567";

describe("rag-eval run provenance", () => {
  it("reads the commit and dirty flag, and degrades to nulls outside a checkout", () => {
    const clean = readGitProvenance((args) => (args[0] === "rev-parse" ? `${COMMIT}\n` : ""));
    assert.deepEqual(clean, { commit: COMMIT, dirty: false });
    const dirty = readGitProvenance((args) => (args[0] === "rev-parse" ? COMMIT : " M app/lib/x.ts\n"));
    assert.equal(dirty.dirty, true);
    const missing = readGitProvenance(() => {
      throw new Error("not a git repository");
    });
    assert.deepEqual(missing, { commit: null, dirty: null });
  });

  it("records the configured model and every distinct provider-reported version per call", async () => {
    const recorder = new ModelCallRecorder();
    let call = 0;
    const versions = ["gemini-x-001", "gemini-x-001", "gemini-x-002"];
    const client = recordingModelClient(
      { models: { generateContent: async () => ({ text: "{}", modelVersion: versions[call++] }) } } as unknown as JdFitModelClient,
      recorder,
    );
    for (let index = 0; index < 3; index += 1) {
      await client.models.generateContent({ model: "gemini-x-latest", contents: "", config: {} });
    }
    assert.deepEqual(recorder.snapshot(), [{ configured: "gemini-x-latest", reported: ["gemini-x-001", "gemini-x-002"], calls: 3 }]);
  });

  it("refuses moving aliases in decision runs and only warns otherwise", () => {
    assert.equal(isMovingModelAlias("gemini-flash-lite-latest"), true);
    assert.equal(isMovingModelAlias("gemini-2.5-flash-lite"), false);
    const models = [{ setting: "JD_FIT_MODEL", model: "gemini-flash-lite-latest" }];
    assert.throws(() => checkPinnedModels(models, true), (error: unknown) => error instanceof RagEvalConfigurationError && /JD_FIT_MODEL=gemini-flash-lite-latest/.test(error.message));
    assert.deepEqual(checkPinnedModels(models, false), ["JD_FIT_MODEL=gemini-flash-lite-latest is a moving alias; results may not be reproducible."]);
    assert.deepEqual(checkPinnedModels([{ setting: "JD_FIT_MODEL", model: "gemini-2.5-flash" }], true), []);
  });

  it("puts the commit, dirty flag, decision flag and models in the report and its Markdown", async () => {
    const report = await runOfflineRagEval(loadRagEvalFixtures(), { git: { commit: COMMIT, dirty: false } });
    assert.deepEqual(report.provenance.git, { commit: COMMIT, dirty: false });
    assert.equal(report.provenance.decision_run, false);
    assert.ok(report.provenance.models.length > 0, "scripted model calls are recorded");
    assert.ok(report.provenance.models.every((entry) => entry.calls > 0));
    assert.match(renderRagEvalMarkdown(report), /Provenance: commit 0123456789ab \(clean\); models: /);
  });

  it("refuses a live decision run before any model call when JD-fit or the seeded parse model is an alias", async () => {
    const fixtures = loadRagEvalFixtures();
    const harness = liveCorpusHarness(fixtures);
    const scripted = scriptedLiveDependencies(fixtures);
    const warnings: string[] = [];
    const input = {
      fixtures,
      manifest: harness.manifest,
      projectRef: TEST_PROJECT_REF,
      port: defaultLiveReadPort(harness.client as unknown as ExperienceServiceClient),
      dependenciesFor: scripted.dependenciesFor,
      clock: () => Date.UTC(2026, 0, 1),
      git: { commit: COMMIT, dirty: false },
      jdFitModel: "gemini-flash-lite-latest",
    };
    await assert.rejects(runLiveRagEval({ ...input, decisionRun: true }), RagEvalConfigurationError);
    const report = await runLiveRagEval({ ...input, warn: (message) => warnings.push(message) });
    assert.ok(warnings.some((message) => message.startsWith("JD_FIT_MODEL=")));
    assert.equal(report.provenance.decision_run, false);
  });
});
