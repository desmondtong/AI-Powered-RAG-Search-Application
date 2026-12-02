import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { mergedMonths as realMergedMonths, monthIndexOf, periodInterval } from "../jdFit/facts";
import {
  FACTS_TODAY,
  FACT_PERIODS,
  HYBRID_PASSAGES,
  HYBRID_QUERIES,
  HYBRID_TOP,
  PACKING_DEFAULT_BUDGET,
  PACKING_EXPERIENCES,
  PACKING_MAX_BUDGET,
  PACKING_MIN_BUDGET,
  PACKING_RANKINGS,
  VALIDATION_CASES,
  VALIDATION_PROVIDED_HANDLES,
} from "./example";
import { chooseSplitEnd, maxForTarget, splitText } from "./model/chunking";
import { eligibility, exampleReachable } from "./model/eligibility";
import { packContext } from "./model/packing";
import { mergedMonths, monthIndex, yearsFact } from "./model/periods";
import { containsPhrase, fuseRankings, keywordRanking } from "./model/rrf";
import { validateClaim } from "./model/validation";
import { EXPLAINER_NUMBERS } from "./numbers";

describe("hybrid search model", () => {
  const kafka = HYBRID_QUERIES.find((query) => query.requirement === "R3")!;
  const keyword = keywordRanking(HYBRID_PASSAGES, kafka.key_terms, kafka.vector);

  it("matches key terms as whole-token phrases", () => {
    assert.ok(containsPhrase("Moved the pipeline to Apache Kafka.", "Apache Kafka"));
    assert.ok(containsPhrase("Maintained a Node.js admin dashboard", "Node.js"));
    assert.ok(!containsPhrase("Kafkaesque queues", "Kafka"));
    assert.ok(!containsPhrase("Apache Spark and Kafka", "Apache Kafka"));
  });

  it("scores each passage as the sum over sides of 1 / (k + rank)", () => {
    for (const k of [0, 10, 60, 120]) {
      for (const result of fuseRankings(kafka.vector, keyword, k)) {
        const expected = (result.vectorRank ? 1 / (k + result.vectorRank) : 0) + (result.keywordRank ? 1 / (k + result.keywordRank) : 0);
        assert.ok(Math.abs(result.score - expected) < 1e-12);
      }
    }
  });

  it("lifts the exact-term passage into the top results, and drops it when the keyword side is off", () => {
    const fused = fuseRankings(kafka.vector, keyword, EXPLAINER_NUMBERS.rrfK);
    assert.ok(fused.slice(0, HYBRID_TOP).some((result) => result.id === "P3"));
    const vectorOnly = fuseRankings(kafka.vector, [], EXPLAINER_NUMBERS.rrfK);
    assert.deepEqual(vectorOnly.map((result) => result.id), kafka.vector);
    assert.ok(!vectorOnly.slice(0, HYBRID_TOP).some((result) => result.id === "P3"));
  });

  it("keeps the running example first for its own requirement", () => {
    const r1 = HYBRID_QUERIES.find((query) => query.requirement === "R1")!;
    const fused = fuseRankings(r1.vector, keywordRanking(HYBRID_PASSAGES, r1.key_terms, r1.vector), EXPLAINER_NUMBERS.rrfK);
    assert.equal(fused[0].id, "P1");
  });

  it("changes the fused order as k changes", () => {
    const orders = new Set([0, 60].map((k) => fuseRankings(kafka.vector, keyword, k).map((result) => result.id).join()));
    assert.equal(orders.size, 2, "the k slider should visibly reorder at least two passages");
  });
});

describe("chunking model", () => {
  it("keeps a span no longer than the maximum whole", () => {
    const text = "word ".repeat(300).trim();
    assert.deepEqual(splitText(text, 1200, 1600).map((part) => part.cut), ["end"]);
  });

  it("cuts at the latest break before the target, which is usually a space", () => {
    const text = "Alpha beta. Gamma delta epsilon zeta.";
    const { end, cut } = chooseSplitEnd(text, 0, text.length, 20, 25);
    assert.equal(text.slice(0, end), "Alpha beta. Gamma ");
    assert.equal(cut, " ");
  });

  it("reassembles the original text with no characters lost", () => {
    const text = "One two three. Four five six; seven, eight nine ten. ".repeat(60);
    for (const target of [100, 300, 1200]) {
      const parts = splitText(text, target, maxForTarget(target, 1200, 1600));
      assert.equal(parts.map((part) => part.text).join(""), text);
      for (const part of parts.slice(0, -1)) assert.ok(part.text.length <= maxForTarget(target, 1200, 1600));
    }
  });

  it("keeps the real 1,200 : 1,600 ratio as the target moves", () => {
    assert.equal(maxForTarget(1200, 1200, 1600), 1600);
    assert.equal(maxForTarget(300, 1200, 1600), 400);
  });
});

describe("computed facts model", () => {
  it("matches the real mergedMonths on the example intervals", () => {
    const model = yearsFact(FACT_PERIODS, FACTS_TODAY);
    const pairs = model.intervals.map((interval): [number, number] => [interval.start, interval.end]);
    assert.equal(mergedMonths(pairs), realMergedMonths(pairs));
  });

  it("matches the real period parser for the example's year, month and Present periods", () => {
    const now = Date.UTC(Number(FACTS_TODAY.slice(0, 4)), Number(FACTS_TODAY.slice(5)) - 1, 15);
    const today = monthIndexOf(now);
    assert.equal(today, monthIndex(FACTS_TODAY));
    assert.deepEqual(
      periodInterval({ start: { value: "2022" }, end: { value: "2024" }, precision: "year" }, today),
      [monthIndex("2022-01"), monthIndex("2024-12")],
    );
    assert.deepEqual(
      periodInterval({ start: { value: "Jun 2024" }, end: { value: "Present" }, precision: "month" }, today),
      [monthIndex("2024-06"), today],
    );
    assert.equal(periodInterval({ start: { value: "a few years" }, end: { value: null }, precision: "label" }, today), null);
  });

  it("counts overlap once, counts Present to today and leaves the unknown period out", () => {
    const model = yearsFact(FACT_PERIODS, FACTS_TODAY);
    assert.deepEqual(model.unknownIds, ["X4"]);
    assert.equal(model.overlapMonths, 7);
    assert.equal(model.totalMonths, 30 + 36 + 23);
    assert.equal(model.totalYears, 7.4);
  });
});

describe("context packing model", () => {
  const pack = (budget: number) => packContext(PACKING_EXPERIENCES, PACKING_RANKINGS, budget, EXPLAINER_NUMBERS.experiencesPerRequirement);

  it("never exceeds the budget", () => {
    for (let budget = PACKING_MIN_BUDGET; budget <= PACKING_MAX_BUDGET; budget += 100) assert.ok(pack(budget).used <= budget);
  });

  it("tries every requirement's best experience before any second experience", () => {
    for (let budget = PACKING_MIN_BUDGET; budget <= PACKING_MAX_BUDGET; budget += 100) {
      const rounds = pack(budget).placements.map((placement) => placement.round);
      assert.deepEqual(rounds, [...rounds].sort((a, b) => a - b));
    }
  });

  it("keeps every requirement's best experience at the default budget and as the budget is lowered", () => {
    // A large first experience can crowd out the next requirement's best, as in context.ts; these budgets avoid that edge.
    for (const budget of [PACKING_MIN_BUDGET, 1000, 2000, 3000, PACKING_DEFAULT_BUDGET, PACKING_MAX_BUDGET]) {
      const result = pack(budget);
      const firstRound = result.placements.filter((placement) => placement.round === 1);
      assert.equal(firstRound.length, PACKING_RANKINGS.length);
      for (const placement of firstRound) assert.notEqual(placement.mode, "skipped", `budget ${budget}: ${placement.requirement}`);
    }
  });

  it("marks an experience that does not fit whole as partial", () => {
    const result = pack(2000);
    assert.ok(result.placements.some((placement) => placement.mode === "partial"));
  });

  it("shares an experience already packed instead of sending it twice", () => {
    const result = pack(PACKING_DEFAULT_BUDGET);
    const sent = result.placements.filter((placement) => placement.mode === "whole" || placement.mode === "partial").map((placement) => placement.experience);
    assert.equal(new Set(sent).size, sent.length);
    assert.ok(result.placements.some((placement) => placement.mode === "shared"));
  });
});

describe("validation model", () => {
  const outcome = (id: string) => validateClaim(VALIDATION_CASES.find((entry) => entry.id === id)!, VALIDATION_PROVIDED_HANDLES);

  it("keeps a valid claim", () => {
    assert.deepEqual(outcome("valid"), { label: "strong", cites: ["E1"], removed: [], rationaleReplaced: false, downgraded: false, rules: ["kept"] });
  });

  it("drops an unknown handle and turns the unsupported partial into missing", () => {
    const result = outcome("unknown-handle");
    assert.equal(result.label, "missing");
    assert.deepEqual(result.removed, ["E9"]);
    assert.deepEqual(result.cites, []);
  });

  it("turns a positive label with no citation into missing", () => {
    assert.equal(outcome("no-citation").label, "missing");
  });

  it("replaces a rationale that mentions an uncited handle and lowers the label to weak", () => {
    const result = outcome("uncited-mention");
    assert.equal(result.label, "weak");
    assert.ok(result.rationaleReplaced);
  });

  it("caps strong at partial when the years total is below the minimum", () => {
    const result = outcome("years-below-minimum");
    assert.equal(result.label, "partial");
    assert.deepEqual(result.rules, ["below-minimum"]);
  });
});

describe("eligibility model", () => {
  it("keeps version 1 reachable while live and while a new draft exists", () => {
    assert.ok(exampleReachable("live"));
    assert.ok(exampleReachable("new-draft"));
    assert.deepEqual(eligibility("new-draft").revisions.find((revision) => revision.status === "draft")?.chunks, []);
  });

  it("removes version 1 when it is superseded, and everything when the file is deleted", () => {
    assert.ok(!exampleReachable("superseded"));
    assert.ok(eligibility("superseded").searchable.every((chunk) => chunk.startsWith("v2")));
    assert.deepEqual(eligibility("deleted").searchable, []);
  });
});
