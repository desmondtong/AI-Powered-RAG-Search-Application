import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { JdFitDeadline } from "../jdFit/generation";
import { checkBullet, checkQuote, figuresOf, type CheckName } from "./checks";
import { loadTailorEvidence } from "./evidence";
import { testReads, testRequest, type TestExperience } from "./testing";

const JOB: TestExperience = {
  id: "job",
  title: "Checkout Rebuild",
  organization: "Studio 54",
  role: "Backend Developer",
  period: ["March 2020", "June 2022"],
  technologies: ["Kafka"],
  passages: [
    { text: "Cut the build time by 40 percent for two teams, from 1,500 to 900 seconds." }, // E1
    { text: "The goal was to cut costs by 70%.", kinds: ["goal"] }, // E2
    { text: "The team of four rebuilt checkout in Docker.", attribution: "team", skills: ["Docker", "Node.js"] }, // E3
    { text: "Worked on the migration to PostgreSQL in May 2021.", attribution: "unspecified", skills: ["PostgreSQL"] }, // E4
    { text: "Company background and history.", kinds: ["background"] }, // E5
    { text: "Tested the payment form and supervised one intern." }, // E6
  ],
};
const SIDE: TestExperience = { id: "side", title: "Side Project", passages: [{ text: "Wrote a parser." }] };

const evidence = () =>
  loadTailorEvidence(
    testRequest([
      { cites: ["job-1", "job-2", "job-3", "job-4", "job-5", "job-6"], key_terms: ["Kubernetes", "PostgreSQL", "testing", "Go"] },
      { cites: ["side-1"] },
    ]),
    testReads([JOB, SIDE]),
    new JdFitDeadline(1_000),
  );

/** bullet, handles, the check that must fail or null, and what the message says. */
type Row = [string, string[], CheckName | null, RegExp?];
const TABLE: Record<string, Row[]> = {
  citations: [
    ["Cut build time.", ["E1"], null],
    ["Cut build time.", [], "citations", /1 to 3/],
    ["Cut build time.", ["E1", "E3", "E4", "E6"], "citations", /not 4/],
    ["Cut build time.", ["E99"], "citations", /Unknown evidence: E99/],
    ["Cut build time and wrote a parser.", ["E1", "E7"], "citations", /one experience/],
    ["Joined a company with a history.", ["E5"], "citations", /only background/],
  ],
  numbers: [
    ["Cut build time by 40%.", ["E1"], null],
    ["Cut build time by 40 per cent.", ["E1"], null],
    ["Cut build time for 2 teams from 1.5k to 900 seconds.", ["E1"], null],
    ["Cut build time by 45%.", ["E1"], "numbers", /45% is not in E1/],
    ["Cut build time for 40 teams.", ["E1"], null], // the critic's work: the figure is there, with another meaning
    ["Cut build time for 900% of teams.", ["E1"], "numbers", /900%/],
    ["Cut build time by 600 seconds.", ["E1"], "numbers", /600/], // correct arithmetic is still arithmetic
    ["Cut build time by about 41%.", ["E1"], "numbers"],
    ["Halved build time.", ["E1"], "numbers", /Halved/],
    ["Cut costs by 70%, and build time by 40%.", ["E1", "E2"], "numbers", /only a goal/],
    ["Cut build time by 40% for twenty-five teams.", ["E1"], "numbers", /twenty-five/],
    ["Cut build time at Studio 54.", ["E1"], null],
  ],
  dates: [
    ["Worked on a migration to PostgreSQL in May 2021.", ["E4"], null],
    ["Cut build time in 2021.", ["E1"], null],
    ["Cut build time in April 2022.", ["E1"], null],
    ["Cut build time in 2018.", ["E1"], "dates", /2018/],
    ["Cut build time in August 2022.", ["E1"], "dates", /August 2022/],
  ],
  names: [
    ["Rebuilt checkout in Docker with a team of four.", ["E3"], null],
    ["Rebuilt checkout in Node.js with a team of four.", ["E3"], null],
    ["Rebuilt checkout in Kubernetes with a team of four.", ["E3"], "names", /"Kubernetes" is a term of the job/],
    ["Kubernetes checkout rebuilt with a team of four.", ["E3"], "names", /Kubernetes/],
    ["Cut build time with Jenkins.", ["E1"], "names", /"Jenkins" is not in E1/],
    ["Cut build time with Kafka.", ["E1"], "names", /Kafka/], // the technology list alone is not enough
    ["Worked on a migration to Postgres.", ["E4"], "names", /Postgres/],
    ["Did testing of the payment form.", ["E6"], null],
    ["AWS build time cut.", ["E1"], "names", /AWS/],
    ["Cut build time as Backend Developer.", ["E1"], null],
    ["Learned to go further with build time.", ["E1"], "names"], // known cost of a job term that is also a word
  ],
  attribution: [
    ["Rebuilt checkout.", ["E3"], "attribution", /team work/],
    ["Rebuilt checkout with a team of four.", ["E3"], null],
    ["Rebuilt checkout together with colleagues.", ["E3"], null],
    ["Cut build time single-handedly.", ["E1"], null],
    ["Worked on the migration alone.", ["E4"], "attribution", /sole credit/],
    ["Worked on the migration.", ["E4"], null],
  ],
  leadership: [
    ["Led the migration.", ["E4"], "leadership", /"Led"/],
    ["Managed the migration.", ["E4"], "leadership"],
    ["Supervised one intern.", ["E6"], null],
    ["Spearheaded build time cuts.", ["E1"], "leadership"],
  ],
  form: [
    ["Cut build time. Tested the payment form.", ["E1", "E6"], "form", /one sentence/],
    [`Cut build time ${"again and ".repeat(25)}again.`, ["E1"], "form", /at most 220/],
    ["I cut build time.", ["E1"], "form", /first person/],
    ["Cut build time (E1).", ["E1"], "form", /handles/],
    ["Cut build time, see https://example.test.", ["E1"], "form", /links/],
    ["", ["E1"], "form", /empty/],
  ],
};

describe("rule checks", () => {
  for (const [group, rows] of Object.entries(TABLE)) {
    it(`accepts and rejects: ${group}`, async () => {
      const loaded = await evidence();
      for (const [text, handles, expected, message] of rows) {
        const failed = checkBullet({ text, handles, requirement_ids: ["R1"] }, loaded, { now: new Date("2026-12-25") });
        assert.deepEqual([...new Set(failed.map((item) => item.check))], expected ? [expected] : [], `${text} -> ${JSON.stringify(failed)}`);
        if (message) assert.match(failed.map((item) => item.message).join(" "), message, text);
      }
    });
  }

  it("needs a known requirement and refuses a repeated bullet", async () => {
    const loaded = await evidence();
    const check = (requirement_ids: string[], others: string[] = []) => checkBullet({ text: "Cut build time.", handles: ["E1"], requirement_ids }, loaded, { others }).map((item) => item.check);
    assert.deepEqual(check(["R1"]), []);
    assert.deepEqual(check([]), ["requirements"]);
    assert.deepEqual(check(["R1", "R9"]), ["requirements"]);
    assert.deepEqual(check(["R1"], ["cut Build time"]), ["form"]);
  });

  it("reads one figure in all its forms", () => {
    const keys = (text: string) => figuresOf(text).filter((figure) => figure.words).map((figure) => figure.key);
    assert.deepEqual(keys("40 percent, 40%, 40 per cent, forty percent"), ["40%", "40%", "40%", "40%"]);
    assert.deepEqual(keys("1.5k and 1,500 and $1.2 million and 90 dollars"), ["1500", "1500", "$1200000", "$90"]);
    assert.deepEqual(keys("250 ms, 12-week, 3x faster, 24/7, the 2nd"), ["250", "12", "3x", "24", "7", "2"]);
    assert.deepEqual(keys("one of them, Python3"), []);
  });
});

describe("quotes", () => {
  const passage = "I had no part in the migration. Moved the database without downtime. I never ran it in production, but I tested it.";
  it("finds words apart from whitespace and capitals", () => {
    assert.equal(checkQuote("moved the  database without downtime.", passage), "ok");
    assert.equal(checkQuote("moved the databases", passage), "not-found");
    assert.equal(checkQuote("data", passage), "not-found");
    assert.equal(checkQuote(" ", passage), "not-found");
  });
  it("counts a quote that drops its sentence's negation as no support", () => {
    assert.equal(checkQuote("part in the migration", passage), "negation-cut");
    assert.equal(checkQuote("ran it in production", passage), "negation-cut");
    assert.equal(checkQuote("Moved the database", passage), "negation-cut");
    assert.equal(checkQuote("I had no part in the migration", passage), "ok");
    assert.equal(checkQuote("I didn't", "I didn't lead it"), "ok");
    assert.equal(checkQuote("lead it", "I didn't lead it"), "negation-cut");
  });
});
