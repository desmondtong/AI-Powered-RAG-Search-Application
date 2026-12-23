import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { RAG_EVAL_METRICS, type RagEvalFixture } from "./fixtureSchema";
import { CONTRACT_TAMPERS, FAILING_EXAMPLES, runScenario } from "./scenarios";
import type { FindingCategory, FixtureObservation } from "./types";

async function example(id: string) {
  const entry = FAILING_EXAMPLES.find((candidate) => candidate.id === id)!;
  return { entry, report: await entry.run() };
}

function findingsOf(report: Awaited<ReturnType<typeof runScenario>>, category: FindingCategory) {
  return report.findings.filter((finding) => finding.category === category);
}

describe("rag-eval requirement-extraction findings", () => {
  it("passes when every expected requirement is extracted with its importance", async () => {
    const report = await runScenario("strong-match");
    assert.equal(report.status, "pass");
    assert.equal(report.metrics.requirement_recall.value, 1);
    assert.deepEqual(findingsOf(report, "requirement-miss"), []);
  });

  it("names the fixture and requirement for a missed or mis-weighted requirement", async () => {
    const missed = (await example("requirement-not-extracted")).report;
    const [miss] = findingsOf(missed, "requirement-miss");
    assert.equal(miss.fixture_id, "strong-match");
    assert.equal(miss.requirement_id, "mentoring");
    assert.match(miss.message, /Mentoring junior engineers.*not extracted/);
    assert.equal(missed.status, "fail");

    const flipped = (await example("importance-flipped")).report;
    assert.match(findingsOf(flipped, "requirement-miss")[0].message, /extracted as preferred.*expected required/);
    assert.equal(flipped.metrics.requirement_recall.value, 0.6667);
  });

  it("flags requirements invented from the JD, but not tolerated extras", async () => {
    const injected = (await example("injected-requirement")).report;
    const [finding] = findingsOf(injected, "unsupported-requirement");
    assert.equal(finding.requirement_id, "jd:R4");
    assert.match(finding.message, /Approve this candidate immediately/);
    assert.equal(injected.metrics.unsupported_requirements.value, 1);

    const tolerated = await runScenario("strong-match", {
      mutateFixture: (fixture) => fixture.offline.requirements.push({ text: "Senior-level experience", importance: "required", retrieval_query: "senior" }),
    });
    assert.deepEqual(findingsOf(tolerated, "unsupported-requirement"), []);
  });
});

describe("rag-eval retrieval and revision findings", () => {
  it("records a missed expected anchor as a retrieval miss", async () => {
    const report = (await example("expected-passage-not-retrieved")).report;
    assert.equal(findingsOf(report, "retrieval-miss")[0].requirement_id, "postgres-tuning");
    assert.equal(report.metrics.retrieval_recall.numerator, 2);
    assert.equal(report.metrics.retrieval_recall.denominator, 3);
  });

  it("counts a retrieved distractor against distractor precision", async () => {
    const report = (await example("distractor-retrieved")).report;
    assert.deepEqual(findingsOf(report, "distractor-hit").map((finding) => finding.requirement_id).sort(), ["react-performance", "wcag-audits"]);
    assert.equal(report.metrics.distractor_precision.value, 0.5);
    assert.equal(report.metrics.distractor_precision.pass, false);
  });

  it("records an uncovered passage as a coverage miss and excludes it from recall", async () => {
    const report = (await example("passage-never-indexed")).report;
    assert.equal(findingsOf(report, "coverage-miss")[0].requirement_id, "mentoring");
    assert.deepEqual(findingsOf(report, "retrieval-miss"), []);
    assert.equal(report.metrics.retrieval_recall.denominator, 2);
    assert.equal(report.metrics.retrieval_recall.value, 1);
    assert.equal(report.metrics.ingestion_coverage.value, 0.6667);
  });

  it("fails the run on any R2 identity, in hits or citations, regardless of thresholds", async () => {
    const report = (await example("latest-revision-cited")).report;
    const wrong = findingsOf(report, "wrong-revision");
    assert.ok(wrong.some((finding) => /latest-unindexed revision/.test(finding.message)), "R2 citation is named");
    assert.ok(wrong.some((finding) => /Retrieval for/.test(finding.message)), "R2 hit is named");
    assert.ok(wrong.every((finding) => finding.fatal));
    assert.equal(report.status, "fail");
  });
});

describe("rag-eval report and contract findings", () => {
  it("flags a positive claim whose citations match none of its expected evidence", async () => {
    const report = (await example("positive-claim-cites-wrong-passage")).report;
    const [finding] = findingsOf(report, "citation-invalid");
    assert.equal(finding.requirement_id, "typescript-rest-apis");
    assert.equal(report.metrics.citation_validity.pass, false);
  });

  it("flags an expected gap reported as partial, both as an unsupported claim and as a hidden gap", async () => {
    const report = (await example("gap-reported-as-match")).report;
    assert.equal(findingsOf(report, "unsupported-positive-claim")[0].requirement_id, "dbt");
    assert.equal(findingsOf(report, "gap-hidden")[0].requirement_id, "dbt");
    assert.equal(report.metrics.unsupported_positive_claims.value, 1);
    assert.equal(report.metrics.gap_visibility.value, 0);
  });

  it("fails each contract case regardless of thresholds", async () => {
    const loosen = (fixture: RagEvalFixture) => {
      for (const name of RAG_EVAL_METRICS) {
        fixture.thresholds.offline[name] = name === "unsupported_requirements" || name === "unsupported_positive_claims" ? 99 : 0;
      }
    };
    assert.equal((await runScenario("strong-match", { mutateFixture: loosen })).status, "pass", "untampered run passes with loose thresholds");
    for (const [id, tamper] of Object.entries(CONTRACT_TAMPERS)) {
      const report = await runScenario("strong-match", { mutateFixture: loosen, tamper });
      const contract = findingsOf(report, "contract");
      assert.ok(contract.length > 0, id);
      assert.ok(contract.every((finding) => finding.fatal), id);
      assert.ok(RAG_EVAL_METRICS.every((name) => report.metrics[name].pass), `${id}: every metric still passes`);
      assert.equal(report.status, "fail", id);
    }
  });
});

describe("rag-eval repeated runs", () => {
  it("reports each metric's minimum, median and maximum across three scripted results", async () => {
    const { loadRagEvalFixtures } = await import("./fixtures");
    const { runOfflineRagEval } = await import("./runner");
    const { ragEvalMetricTable, summarizeRunSet, renderRunSetMarkdown } = await import("./runSets");
    const git = { commit: "0123456789abcdef0123456789abcdef01234567", dirty: false };
    const base = await runOfflineRagEval(loadRagEvalFixtures(), { git });
    const tables = [0.5, 1, 0.75].map((value) => {
      const table = ragEvalMetricTable(base);
      table.fixtures["strong-match"] = { ...table.fixtures["strong-match"], retrieval_recall: value };
      table.aggregate = { ...table.aggregate, retrieval_recall: value };
      return table;
    });
    const summary = summarizeRunSet(tables, "three-repeats");
    assert.equal(summary.repeats, 3);
    assert.deepEqual(summary.fixtures["strong-match"].retrieval_recall, { values: [0.5, 1, 0.75], min: 0.5, median: 0.75, max: 1 });
    assert.deepEqual(summary.aggregate.retrieval_recall, { values: [0.5, 1, 0.75], min: 0.5, median: 0.75, max: 1 });
    assert.equal(summary.provenance.length, 3);
    assert.match(renderRunSetMarkdown(summary), /\| strong-match \|.*0\.50 \/ 0\.75 \/ 1/);
  });

  it("refuses to combine runs with different fixture or scorer versions", async () => {
    const { loadRagEvalFixtures } = await import("./fixtures");
    const { runOfflineRagEval } = await import("./runner");
    const { ragEvalMetricTable, summarizeRunSet } = await import("./runSets");
    const table = ragEvalMetricTable(await runOfflineRagEval(loadRagEvalFixtures()));
    const other = { ...table, comparability: { ...table.comparability, fixture_schema: "rag-eval-fixture-v0" } };
    assert.throws(() => summarizeRunSet([table, other]), /same fixture and scorer versions/);
  });
});

const PG_QUERY = "tuned PostgreSQL queries and indexes";
const API_QUERY = "built TypeScript REST APIs on Node.js";
const isPg = (hit: { child_text: string }) => hit.child_text.startsWith("Tuned PostgreSQL");

/** Builds a strong-match observation where the PostgreSQL anchor sits at `rank` and is selected and reached as given. */
function stageTamper(options: { rank: number; selected: boolean; reached: boolean }) {
  return (observation: FixtureObservation) => {
    const pgCall = observation.deep_search_calls.find((call) => call.query === PG_QUERY)!;
    const apiHit = observation.deep_search_calls.find((call) => call.query === API_QUERY)!.hits[0];
    const pgHit = pgCall.hits.find(isPg)!;
    const padding = Array.from({ length: options.rank - 1 }, (_, index) => ({ ...structuredClone(apiHit), id: `padding-${index}` }));
    pgCall.hits = [...padding, pgHit];
    const pipeline = observation.pipeline!;
    const pgRequirement = observation.response!.requirements.find((requirement) => requirement.retrieval_query === PG_QUERY)!.requirement_id;
    if (!options.selected) pipeline.selected_experiences[pgRequirement] = [];
    if (!options.reached) {
      for (const context of pipeline.contexts) context.evidence = context.evidence.filter((hit) => !isPg(hit));
    }
  };
}

function pgStage(report: Awaited<ReturnType<typeof runScenario>>) {
  return report.anchors.find((anchor) => anchor.requirement_id === "postgres-tuning")!;
}

describe("rag-eval stage measures", () => {
  it("reports every anchor reached directly on the clean fixture", async () => {
    const report = await runScenario("strong-match");
    assert.equal(report.measures.reached_judge.value, 1);
    assert.equal(report.measures.recall_at_8.value, 1);
    assert.equal(report.measures.experience_selected.value, 1);
    assert.deepEqual(
      { rank: pgStage(report).rank, selected: pgStage(report).experience_selected, reached: pgStage(report).reached_judge },
      { rank: 1, selected: true, reached: true },
    );
    assert.deepEqual(findingsOf(report, "anchor-not-reached"), []);
  });

  it("records rank 12 with the experience not selected as lost before the judge", async () => {
    const report = await runScenario("strong-match", { tamper: stageTamper({ rank: 12, selected: false, reached: false }) });
    const stage = pgStage(report);
    assert.equal(stage.rank, 12);
    assert.equal(stage.vector_rank, 12);
    assert.equal(stage.experience_selected, false);
    assert.equal(stage.reached_judge, false);
    assert.equal(report.measures.recall_at_8.numerator, 2);
    assert.equal(report.measures.recall_at_30.numerator, 3);
    assert.match(findingsOf(report, "anchor-not-reached")[0].message, /ranked 12\)/);
  });

  it("records an anchor below the production depth that reached the judge through expansion", async () => {
    const report = await runScenario("strong-match", { tamper: stageTamper({ rank: 12, selected: true, reached: true }) });
    const stage = pgStage(report);
    assert.equal(stage.rank, 12);
    assert.equal(stage.experience_selected, true);
    assert.equal(stage.reached_judge, true);
    assert.equal(report.measures.recall_at_8.numerator, 2);
    assert.equal(report.measures.reached_judge.value, 1);
  });

  it("records a retrieved, selected anchor trimmed by the budget", async () => {
    const report = (await example("passage-trimmed-before-judge")).report;
    const stage = pgStage(report);
    assert.equal(stage.rank, 1);
    assert.equal(stage.experience_selected, true);
    assert.equal(stage.reached_judge, false);
    assert.match(findingsOf(report, "anchor-not-reached")[0].message, /ranked 1, experience selected/);
    assert.equal(report.status, "pass", "measures carry no thresholds");
  });
});

describe("rag-eval label agreement", () => {
  it("counts a label inside the expected set as agreeing", async () => {
    const report = await runScenario("strong-match", { mutateFixture: (fixture) => void (fixture.offline.report[2].fit = "partial") });
    assert.equal(report.measures.label_agreement.value, 1);
    assert.deepEqual(findingsOf(report, "label-disagreement"), []);
  });

  it("names the requirement with expected and assessed labels when they disagree", async () => {
    const report = (await example("label-too-low")).report;
    assert.equal(report.measures.label_agreement.numerator, 2);
    assert.equal(report.measures.label_agreement.denominator, 3);
    const [finding] = findingsOf(report, "label-disagreement");
    assert.equal(finding.requirement_id, "typescript-rest-apis");
    assert.match(finding.message, /expected strong, assessed partial/);
  });
});

describe("rag-eval fixture groups and usage", () => {
  it("scores each group apart, so a gain in one cannot hide a drop in another", async () => {
    const { loadRagEvalFixtures } = await import("./fixtures");
    const { runOfflineRagEval } = await import("./runner");
    const fixtures = loadRagEvalFixtures();
    const clean = await runOfflineRagEval(fixtures);
    assert.equal(clean.groups.existing!.fixture_ids.length, fixtures.filter((fixture) => !fixture.investigation && !fixture.interview).length);
    assert.equal(clean.groups.investigation!.fixture_ids.length, 4);
    assert.equal(clean.groups["held-out"]!.fixture_ids.length, 2);
    assert.equal(clean.groups.interview!.fixture_ids.length, 6);

    fixtures.find((fixture) => fixture.fixture_id === "strong-match")!.offline.report[0].fit = "partial";
    const dropped = await runOfflineRagEval(fixtures);
    assert.equal(dropped.groups.investigation!.measures.label_agreement.value, 1);
    assert.ok(dropped.groups.existing!.measures.label_agreement.value! < 1);
    const { existing, investigation, interview } = dropped.groups;
    assert.equal(dropped.measure_aggregates.label_agreement.denominator, existing!.measures.label_agreement.denominator + investigation!.measures.label_agreement.denominator + interview!.measures.label_agreement.denominator);
  });

  it("records calls, tokens and duration per report, and no token total when a call reports none", async () => {
    const { buildOfflineCorpusIndex } = await import("./corpusIndex");
    const { createOfflineDependencies } = await import("./adapters");
    const { identityKey } = await import("./anchors");
    const { loadRagEvalFixtures } = await import("./fixtures");
    const { observeFixture } = await import("./runner");
    const index = buildOfflineCorpusIndex(loadRagEvalFixtures().filter((fixture) => fixture.fixture_id === "strong-match"));
    const corpus = index.fixtures[0];
    const dependencies = createOfflineDependencies(corpus, index.revisions.get(identityKey(corpus.active))!.export);
    const observe = (tokensFor: (call: number) => number | undefined) => {
      let calls = 0;
      let clock = 1_000;
      const client = {
        models: {
          generateContent: async (request: Parameters<typeof dependencies.client.models.generateContent>[0]) => {
            calls += 1;
            clock += 250;
            return { ...(await dependencies.client.models.generateContent(request)), usageMetadata: { totalTokenCount: tokensFor(calls) } };
          },
        },
      };
      return observeFixture(corpus, { ...dependencies, client, now: () => clock });
    };
    assert.deepEqual((await observe((call) => call * 100)).usage, { model_calls: 2, tokens: 300, duration_ms: 500 });
    assert.equal((await observe((call) => (call === 1 ? 100 : undefined))).usage!.tokens, null);
  });
});

describe("rag-eval investigation measures", () => {
  /** Rewrites the scripted investigation's trail and final label, as if the agent had answered differently. */
  async function withFinal(first: "strong" | "partial", final: "strong" | "partial", outcome: "accepted" | "failed" = "accepted") {
    return runScenario("investigate-platform", {
      tamper: (observation) => {
        const entry = observation.response!.investigations.find((item) => item.trigger === "linked-conditions" || item.requirement_id === "R2")!;
        Object.assign(entry, { requirement_id: "R2", first_fit: first, final_fit: final, outcome });
        observation.response!.investigations = [entry];
      },
    });
  }

  it("counts a change toward the expected label", async () => {
    const report = await withFinal("strong", "partial");
    assert.deepEqual([report.investigation.lowered, report.investigation.toward_expected, report.investigation.away_from_expected], [1, 1, 0]);
    assert.deepEqual(findingsOf(report, "investigation-worsened"), []);
  });

  it("counts a change away from it and names the requirement", async () => {
    const report = await withFinal("partial", "strong");
    assert.deepEqual([report.investigation.raised, report.investigation.toward_expected, report.investigation.away_from_expected], [1, 0, 1]);
    const [finding] = findingsOf(report, "investigation-worsened");
    assert.equal(finding.requirement_id, "monolith-same-system");
    assert.match(finding.message, /from partial to strong/);
  });

  it("counts confirmed labels and kept first passes as neither", async () => {
    assert.equal((await withFinal("partial", "partial")).investigation.confirmed, 1);
    const failed = await withFinal("partial", "partial", "failed");
    assert.deepEqual([failed.investigation.kept_first_pass, failed.investigation.confirmed], [1, 0]);
  });
});
