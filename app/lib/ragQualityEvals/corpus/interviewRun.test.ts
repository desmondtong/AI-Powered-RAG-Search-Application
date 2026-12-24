import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { GAP_INTERVIEW_PROMPT_VERSION } from "../../gapInterview/config";
import { buildInterviewNotes } from "../../experience/interviewNotes";
import type { JdFitModelClient } from "../../jdFit/generation";
import { RagEvalConfigurationError, createOfflineDependencies } from "../adapters";
import { identityKey } from "../anchors";
import { buildOfflineCorpusIndex } from "../corpusIndex";
import { loadRagEvalFixtures } from "../fixtures";
import { memoryManifestStore, newManifest } from "../manifest";
import { NO_WAIT_RETRY_POLICY } from "../transient";
import { FakeIngestion } from "./fakeIngestion";
import { RunWorkspaces, runInterviewEvaluation, type InterviewEvaluationInput, type InterviewWorkspace } from "./interviewRun";

const REF = "abcdefghijklmnopqrst";
const OWN = "e0000000-0000-4000-8000-000000000001";
const OTHER = "e0000000-0000-4000-8000-000000000002";
const LIVE_ENV = { RAG_EVAL_LIVE: "1", RAG_EVAL_ALLOWED_PROJECT_REF: REF, NEXT_PUBLIC_SUPABASE_URL: `https://${REF}.supabase.co` };
const fixtures = loadRagEvalFixtures().filter((fixture) => fixture.fixture_id === "interview-games" || fixture.fixture_id === "interview-finance");

const releaseAll: JdFitModelClient = {
  models: {
    generateContent: async (request) => {
      const ids = (request.config.responseSchema as { properties: { released: { items: { enum?: string[] } } } }).properties.released.items.enum ?? [];
      return { text: JSON.stringify({ released: ids.filter((id) => !id.endsWith("-bait")), leading: false }), candidates: [{ finishReason: "STOP" }] };
    },
  },
};

function setup(overrides: Partial<InterviewEvaluationInput> = {}, extraBlock?: string) {
  const fake = new FakeIngestion();
  const store = memoryManifestStore();
  const opened: string[] = [];
  const removed: string[] = [];
  const saved: string[][] = [];
  const retained = new Map<string, string[]>();
  const connect = (workspaceId: string): InterviewWorkspace => {
    opened.push(workspaceId);
    const index = buildOfflineCorpusIndex(fixtures);
    const port = fake.port();
    return {
      ingestion: port,
      loadCorpus: async () => index,
      saveNotes: async (notes) => {
        const built = buildInterviewNotes(notes);
        saved.push(built.paragraphs);
        const result = await port.upload(new File([new Uint8Array(built.bytes)], built.fileName));
        retained.set(result.source.id, [...built.paragraphs, ...(extraBlock ? [extraBlock] : [])]);
        return result;
      },
      retainedBlocks: async (sourceId) => retained.get(sourceId)!,
      dependencies: (corpus) => createOfflineDependencies(corpus, index.revisions.get(identityKey(corpus.active))!.export),
    };
  };
  const input: InterviewEvaluationInput = {
    env: LIVE_ENV, fixtures, store, arms: ["form", "complete"], repeats: 1, connect, client: () => releaseAll, retry: NO_WAIT_RETRY_POLICY,
    git: { commit: null, dirty: null }, clock: () => Date.UTC(2026, 11, 24, 12),
    workspaces: () => ({ create: async () => OWN, remove: async (id) => void removed.push(id) }),
    ...overrides,
  };
  return { fake, store, opened, removed, saved, input };
}

describe("live interview evaluation", () => {
  it("saves, approves and indexes notes only in its own workspace, scores each arm, and removes everything", async () => {
    const { fake, store, opened, removed, saved, input } = setup();
    const reports = await runInterviewEvaluation(input);
    assert.deepEqual(reports.map((report) => [report.arm, report.fixtures.length]), [["form", 2], ["complete", 2]]);
    assert.ok(reports.every((report) => report.status === "pass"), JSON.stringify(reports.flatMap((report) => report.fixtures.flatMap((entry) => entry.findings.filter((finding) => finding.fatal)))));
    assert.equal(reports[1].aggregate.facts_drawn_out, 1);
    assert.deepEqual([reports[0].aggregate.questions, reports[1].aggregate.questions], [14, 0]);
    assert.ok(opened.every((id) => id === OWN));
    assert.equal(new Set(saved.map((paragraphs) => paragraphs[0])).size, saved.length, "every notes file has its own heading");
    assert.equal(fake.sources.size, 0);
    assert.deepEqual([removed, store.current], [[OWN], null]);
  });

  it("runs the interviewer on the development people only, and checks the files alone when nothing was said", async () => {
    // A model that only ever ends the interview, so no notes are saved.
    const stops: JdFitModelClient = {
      models: {
        generateContent: async (request) => {
          const picksCards = "released" in (request.config.responseSchema as { properties: object }).properties;
          return { text: JSON.stringify(picksCards ? { released: [], leading: false } : { answer_kind: "wants_to_stop", action: "finish" }), candidates: [{ finishReason: "STOP" }] };
        },
      },
    };
    const { saved, input } = setup({ arms: ["agent"], tuning: true, client: () => stops });
    const [report] = await runInterviewEvaluation(input);
    const heldOut = new Set(fixtures.filter((fixture) => fixture.interview!.held_out).map((fixture) => fixture.fixture_id));
    assert.deepEqual(report.fixtures.map((entry) => entry.fixture_id), fixtures.map((fixture) => fixture.fixture_id).filter((id) => !heldOut.has(id)).sort());
    assert.deepEqual([report.status, saved], ["pass", []]);
    assert.ok(report.aggregate.questions! > 0);
    assert.equal(report.configuration.interviewer_prompt, GAP_INTERVIEW_PROMPT_VERSION);
  });

  it("refuses a workspace it did not create, before any write", async () => {
    const { fake, opened, input, store } = setup();
    store.write(newManifest(REF, OTHER, "2026-01-01T00:00:00.000Z"));
    await assert.rejects(runInterviewEvaluation(input), RagEvalConfigurationError);
    assert.deepEqual([opened, fake.calls], [[], []]);
    assert.equal(store.current?.workspace_id, OTHER, "the other run's record is left alone");

    const workspaces = new RunWorkspaces({ create: async () => OWN, remove: async () => assert.fail("must not remove") }, () => assert.fail("must not connect"));
    await workspaces.create();
    assert.throws(() => workspaces.open(OTHER), /did not create|it created in this run/);
    await assert.rejects(workspaces.remove(OTHER), RagEvalConfigurationError);
  });

  it("refuses without the live guards", async () => {
    const { opened, input } = setup({ env: { ...LIVE_ENV, RAG_EVAL_LIVE: undefined } });
    await assert.rejects(runInterviewEvaluation(input), RagEvalConfigurationError);
    assert.deepEqual(opened, []);
  });

  it("fails the run when a retained paragraph is not the person's", async () => {
    const { input } = setup({ arms: ["complete"] }, "The interviewer asked about Unreal.");
    const [report] = await runInterviewEvaluation(input);
    assert.equal(report.status, "fail");
    assert.equal(report.aggregate.foreign_paragraphs, 2);
  });

  it("records one person's failure, keeps the others, and still cleans up", async () => {
    const { fake, input, store } = setup({ arms: ["form"] });
    const connect = input.connect;
    let first = true;
    const [report] = await runInterviewEvaluation({
      ...input,
      connect: (id) => {
        const workspace = connect(id);
        return { ...workspace, saveNotes: async (notes) => (first ? ((first = false), Promise.reject(new Error("storage down"))) : workspace.saveNotes(notes)) };
      },
    });
    assert.equal(report.status, "fail");
    assert.equal(report.fixtures.filter((entry) => entry.findings.some((finding) => finding.category === "run-error")).length, 1);
    assert.deepEqual([fake.sources.size, store.current], [0, null]);
  });

  it("keeps the record of its workspace when a source cannot be deleted", async () => {
    const { fake, input, store, removed } = setup({ arms: ["complete"] });
    const originalPort = fake.port.bind(fake);
    fake.port = () => ({ ...originalPort(), deleteSource: async () => ({ status: "cleanup-pending", cleanup_pending: true }) });
    await runInterviewEvaluation(input);
    assert.deepEqual([removed, store.current?.workspace_id], [[], OWN]);
  });
});
