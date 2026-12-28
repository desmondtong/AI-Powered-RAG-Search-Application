import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, it } from "node:test";
import type { JdFitModelClient } from "../../jdFit/generation";
import { resumeTailorSettings } from "../../resumeTailor/config";
import { NO_WAIT_RETRY_POLICY } from "../transient";
import { loadTailoringFixtures } from "./fixtures";
import { DailyLimitError, Pacer } from "./pacer";
import { PartialRun } from "./partial";
import { runTailoringEvaluation, type FinishedCase } from "./runner";

const root = mkdtempSync(join(tmpdir(), "pacer-"));
after(() => rmSync(root, { recursive: true }));
const request = { model: "m", contents: "", config: {} } as Parameters<JdFitModelClient["models"]["generateContent"]>[0];

function simulated(perDay = 100, start = Date.parse("2026-12-25T20:00:00Z")) {
  let now = start;
  const at: number[] = [];
  const inner: JdFitModelClient = { models: { generateContent: async () => (at.push(now), { text: JSON.stringify({ bullets: [] }), candidates: [{ finishReason: "STOP" }] }) } };
  const ledger = join(root, `${Math.random()}.log`);
  const make = () => new Pacer(inner, { perMinute: 3, perDay, ledger, now: () => now, sleep: async (ms) => void (now += ms) });
  return { make, at, advance: (ms: number) => (now += ms), now: () => now };
}

describe("free-tier pacer", () => {
  it("never starts more calls in a minute than allowed, and leaves the waiting out of the clock", async () => {
    const time = simulated();
    const pacer = time.make();
    const before = pacer.clock();
    await Promise.all(Array.from({ length: 10 }, () => pacer.client.models.generateContent(request)));
    assert.equal(time.at.length, 10);
    for (const start of time.at) assert.ok(time.at.filter((call) => call >= start && call < start + 60_000).length <= 3);
    assert.ok(time.now() - Date.parse("2026-12-25T20:00:00Z") > 180_000);
    assert.equal(pacer.clock(), before);
    time.advance(500);
    assert.equal(pacer.clock(), before + 500);
  });

  it("counts the calls of the Pacific day across restarts and stops at the limit", async () => {
    const time = simulated(4);
    for (let index = 0; index < 4; index += 1) await time.make().client.models.generateContent(request);
    const pacer = time.make();
    await assert.rejects(pacer.ready(1), DailyLimitError);
    await assert.rejects(pacer.client.models.generateContent(request), DailyLimitError);
    time.advance(12 * 3_600_000);
    assert.equal(time.make().left(), 4, "a new day in California");
  });

  it("believes the provider when it says that the day is over", async () => {
    const pacer = new Pacer({ models: { generateContent: async () => Promise.reject(new Error("429 RESOURCE_EXHAUSTED GenerateRequestsPerDayPerProjectPerModel-FreeTier")) } }, { ledger: join(root, "provider.log") });
    await assert.rejects(pacer.client.models.generateContent(request), /429/);
    await assert.rejects(pacer.ready(1), DailyLimitError);
  });

  it("does work again when the computer slept during it, whether it failed or not", async () => {
    const time = simulated();
    const pacer = time.make();
    let runs = 0;
    let told = 0;
    const work = async () => {
      runs += 1;
      if (runs <= 2) time.advance(900_000);
      if (runs === 1) throw new Error("out of time");
      return runs;
    };
    assert.equal(await pacer.awake(work, () => (told += 1)), 3);
    assert.equal(told, 2);
    await assert.rejects(pacer.awake(async () => Promise.reject(new Error("real"))), /real/);
  });

  it("goes on the next day with the finished fixtures and keeps nothing of the one that was cut off", async () => {
    const time = simulated(5);
    const fixtures = loadTailoringFixtures().slice(0, 3);
    const run = (partial: PartialRun) => {
      const pacer = time.make();
      return runTailoringEvaluation(fixtures, { client: pacer.client, pacer, settings: resumeTailorSettings({}), variant: "critic-off", git: { commit: null, dirty: null }, retry: NO_WAIT_RETRY_POLICY }, { decisionRun: false, saved: partial.part<FinishedCase>("repeat-1"), startedAt: partial.started_at });
    };
    const open = () => new PartialRun("days", { commit: "a" }, root);
    await assert.rejects(run(open()), DailyLimitError);
    const kept = open().size();
    assert.ok(kept > 0 && kept < 3);
    const callsBefore = time.at.length;
    let finished: Awaited<ReturnType<typeof run>> | null = null;
    for (let day = 0; day < 4 && !finished; day += 1) {
      time.advance(24 * 3_600_000);
      finished = await run(open()).catch((error) => (assert.ok(error instanceof DailyLimitError), null));
    }
    assert.deepEqual(finished!.report.cases.map((entry) => entry.fixture_id), fixtures.map((fixture) => fixture.fixture_id));
    assert.ok(time.at.length > callsBefore);
    assert.ok(finished!.report.cases.every((entry) => entry.within_limits));
    assert.throws(() => new PartialRun("days", { commit: "b" }, root), /another commit/);
  });
});
