import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { JdFitDeadline } from "../jdFit/generation";
import { CRITIC_SYSTEM, criticView, reviewContents } from "./critic";
import { loadTailorEvidence } from "./evidence";
import { testReads, testRequest } from "./testing";
import { readReview, verdictOf, type Review } from "./verdict";
import { WRITER_SYSTEM } from "./writer";

const evidence = () =>
  loadTailorEvidence(
    testRequest([{ text: "Migrations", cites: ["job-1"] }, { text: "Pilots", cites: ["job-2"] }, { text: "Other", cites: ["side-1"] }]),
    testReads([
      { id: "job", title: "Store App", organization: "Harbor Foods", role: "Developer", passages: [{ text: "I never ran it in production. Moved the database without downtime.", skills: ["PostgreSQL"] }, { text: "The app was piloted in one store." }, { text: "The pilot was stopped after a month." }] },
      { id: "side", title: "Side Project", passages: [{ text: "Built a recipe site." }] },
    ]),
    new JdFitDeadline(5_000),
  );
const claim = (words: string, quote: string | null, handle: string | null = "E1", verdict: Review["claims"][number]["verdict"] = "supported") => ({ words, quote, handle, verdict, note: "Because." });
const relevance = [{ requirement_id: "R1", relevant: true, note: "Fits." }];

describe("critic view", () => {
  it("holds the bullet, its requirements and its experience, and nothing of the writer or the run", async () => {
    const bullet = { bullet_id: "B7", text: "Piloted the app in one store.", requirement_ids: ["R2"], handles: ["E2"], status: "checked" as const, rounds: 3, objections: [{ words: "in stores", kind: "inflated" as const, note: "EARLIER" }], reason: null };
    const view = criticView(bullet, await evidence());
    assert.deepEqual(Object.keys(view).sort(), ["approved_details", "bullet", "passages", "requirements"]);
    assert.deepEqual(view.requirements, [{ id: "R2", text: "Pilots" }]);
    assert.deepEqual(view.passages.map((passage) => [passage.handle, passage.cited]), [["E1", false], ["E2", true], ["E3", false]]);
    const prompt = `${CRITIC_SYSTEM}\n${reviewContents(view)}`;
    assert.doesNotMatch(prompt, /EARLIER|B7|round|revis|recipe site/i);
    for (const line of WRITER_SYSTEM.split("\n").filter((item) => item.length > 60)) assert.ok(!prompt.includes(line), line);
    assert.deepEqual(criticView({ ...bullet, dispute: { handle: "E2", words: "one store" } }, await evidence()).read_again, { handle: "E2", words: "one store" });
  });
});

describe("verdict", () => {
  const judge = async (claims: Review["claims"], handles = ["E1"], relevant = relevance) => verdictOf({ claims, relevance: relevant }, { text: "The bullet.", handles }, await evidence());
  const kinds = async (...input: Parameters<typeof judge>) => (await judge(...input)).objections.map((item) => item.kind);

  it("accepts a claim only with real words of a cited passage, a skill or the approved details", async () => {
    assert.deepEqual(await kinds([claim("Moved the database", "Moved the  database without downtime"), claim("PostgreSQL", "postgresql"), claim("Harbor Foods", "Harbor Foods", "details")]), []);
    for (const flawed of [claim("x", "Rewrote the database"), claim("x", null), claim("x", "piloted in one store", "E2"), claim("x", "Built a recipe site", "E4"), claim("x", "piloted", "E9"), claim("x", "Harbor Bank", "details")]) {
      assert.deepEqual(await kinds([flawed]), ["unsupported"], JSON.stringify(flawed));
    }
  });

  it("refuses a quote that cuts off a no", async () => {
    const { objections } = await judge([claim("Ran it in production", "ran it in production")]);
    assert.match(objections[0].note, /limits or denies/);
    assert.deepEqual(await kinds([claim("without downtime", "Moved the database without downtime")]), []);
  });

  it("does not pass a critic that marks everything supported without proof", async () => {
    assert.deepEqual(await kinds([claim("Everything", "Everything is supported")]), ["unsupported"]);
  });

  it("keeps the critic's objections and the requirements it finds relevant", async () => {
    const verdict = await judge([claim("in stores", "one store", "E2", "inflated")], ["E2"], [...relevance, { requirement_id: "R2", relevant: false, note: "No." }]);
    assert.deepEqual(verdict, { objections: [{ words: "in stores", kind: "inflated", note: "Because." }], relevant: ["R1"] });
    assert.deepEqual(await kinds([claim("Moved the database", "Moved the database without downtime")], ["E1"], [{ requirement_id: "R1", relevant: false, note: "No." }]), ["irrelevant"]);
  });
});

describe("complete reviews", () => {
  const read = (claims: string[], bullet: string, answered = ["R1"]) => readReview({ claims: claims.map((words) => claim(words, "x")), relevance: answered.map((requirement_id) => ({ requirement_id, relevant: true, note: "" })) }, bullet, ["R1"]);

  it("needs every word that says something, and every requirement", () => {
    assert.equal(read(["Rolled out the app", "company-wide"], "Rolled out the app company-wide.").ok, true);
    assert.equal(read(["Cut … the time", "costs and"], "Cut costs and the time.").ok, true);
    const skipped = read(["Rolled out the app"], "Rolled out the app company-wide.");
    assert.match(skipped.ok ? "" : skipped.error, /company, wide/);
    assert.equal(read(["Ran"], "Ran without downtime").ok, false);
    assert.equal(read(["Ran it"], "Ran it.", []).ok, false);
  });

  it("drops a claim about words the bullet does not have", () => {
    const review = read(["Ran it", "Led the team"], "Ran it.");
    assert.deepEqual(review.ok && review.value.claims.map((item) => item.words), ["Ran it"]);
  });
});
