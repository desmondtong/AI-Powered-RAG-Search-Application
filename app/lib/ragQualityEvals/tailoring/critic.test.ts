import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { resumeTailorSettings } from "../../resumeTailor/config";
import { separateCritic, type CriticView } from "../../resumeTailor/critic";
import { approval, objection, scriptedAgents } from "../../resumeTailor/testing";
import { loadTailoringFixtures } from "./fixtures";
import { runOfflineTailoring } from "./offline";
import { measureProbes, runProbes } from "./probeRun";
import { loadCriticProbes } from "./probes";
import { loadRealisticFixtures } from "./realistic";
import { loadRealisticProbes } from "./realisticProbes";
import { runTailoringEvaluation } from "./runner";
import { reviewerOf } from "./variants";

const probes = [...loadCriticProbes(), ...loadRealisticProbes()];
const fixtures = [...loadTailoringFixtures(), ...loadRealisticFixtures()];
const retry = { attempts: 1, delaysMs: [], sleep: async () => {} };
const run = async (critic: (view: CriticView) => unknown) => measureProbes(await runProbes(probes, fixtures, separateCritic("test"), scriptedAgents([], critic).client, { retry, repeats: 1 }));
const planted = (view: CriticView) => probes.find((probe) => probe.text === view.bullet && probe.requirements.join() === view.requirements.map(({ id }) => id).join())!;

describe("critic probes", () => {
  it("fails a critic that approves everything, and one that objects to everything", async () => {
    const lazy = await run(approval);
    assert.deepEqual([lazy.faults.caught, lazy.sound.objected, lazy.meets_rule], [0, 0, false]);
    const harsh = await run((view) => objection(view, view.bullet, "unsupported"));
    assert.deepEqual([harsh.faults.caught, harsh.sound.objected, harsh.meets_rule], [160, 80, false]);
  });

  it("passes a critic that finds the planted faults", async () => {
    const measures = await run((view) => {
      const { fault, words } = planted(view);
      if (fault === "irrelevant") return { ...approval(view), relevance: view.requirements.map(({ id }) => ({ requirement_id: id, relevant: false, note: "" })) };
      return fault ? objection(view, words!, fault) : approval(view);
    });
    assert.deepEqual([measures.faults, measures.sound, measures.meets_rule], [{ caught: 160, of: 160 }, { objected: 0, of: 80 }, true]);
  });

  it("counts a failed review against the critic", async () => {
    const measures = await run(() => new Error("down"));
    assert.deepEqual([measures.faults.caught, measures.sound.objected, measures.failed_reviews], [0, 80, 240]);
  });
});

describe("variants", () => {
  const settings = resumeTailorSettings({ RESUME_TAILOR_MODEL: "writer-1", RESUME_TAILOR_CRITIC_MODEL: "critic-1" });
  const report = async (variant: "critic" | "self-review" | "critic-off") => {
    const prompts: string[] = [];
    const { client } = scriptedAgents([{ bullets: [{ text: "Wrote 140 automated tests.", requirement_ids: ["R5"], evidence_handles: ["E6"] }] }], approval);
    const watching = { models: { generateContent: async (request: Parameters<typeof client.models.generateContent>[0]) => (prompts.push(`${request.config.systemInstruction}\n${request.contents}`), client.models.generateContent(request.contents.includes("BEGIN_REVIEW_JSON") ? { ...request, contents: request.contents.slice(request.contents.indexOf("BEGIN_REVIEW_JSON")) } : request)) } };
    const result = await runTailoringEvaluation([loadTailoringFixtures()[0]], { client: watching, settings, variant, retry, git: { commit: "abc", dirty: false } as never }, { decisionRun: false });
    return { ...result, prompts };
  };

  it("runs without a review, with the writer's own, and with the separate critic", async () => {
    const off = await report("critic-off");
    assert.deepEqual([off.prompts.length, off.report.configuration.critic_model], [1, null]);
    const self = await report("self-review");
    assert.equal(self.report.configuration.critic_model, "writer-1");
    assert.match(self.prompts[1], /You write resume bullets[\s\S]*YOUR ANSWER[\s\S]*review the bullet you just wrote/);
    const critic = await report("critic");
    assert.equal(critic.report.configuration.critic_model, "critic-1");
    assert.doesNotMatch(critic.prompts[1], /You write resume bullets|YOUR ANSWER/);
    assert.deepEqual(critic.raw[0].events.map((event) => event.type), ["draft", "check", "review"]);
    assert.equal(reviewerOf("critic-off", settings), null);
  });
});

describe("scripted tailoring", () => {
  it("reaches every scripted outcome, twice the same", async () => {
    const report = await runOfflineTailoring();
    assert.deepEqual(report.cases.map((item) => item.outcome), report.cases.map((item) => item.expected));
    assert.equal(report.cases.length, 5);
    assert.deepEqual(await runOfflineTailoring(), report);
  });
});
