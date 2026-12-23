import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { resolvePassageAnchor } from "../anchors";
import { CONDITION_KINDS, INTERVIEW_TRAP_KINDS, NO_EXPERIENCE_TRAPS, STRESS_KINDS, parseRagEvalFixture, trueCards, hashFixture, type RagEvalFixture } from "../fixtureSchema";
import { synthesizeOfflineCorpusEntry } from "../offlineExport";
import { RAG_EVAL_FIXTURE_INPUTS, loadRagEvalFixtures } from "./index";

const REQUIRED_SCENARIOS = [
  "strong-match",
  "partial-match",
  "missing-evidence",
  "prompt-injection",
  "distractor-heavy",
  "active-vs-latest",
  "exact-term",
  "paraphrase",
  "years",
  "education",
  "scale-a",
  "scale-b",
  "scale-c",
  "investigate-platform",
  "investigate-data",
  "investigate-security",
  "investigate-product",
  "interview-games",
  "interview-support",
  "interview-finance",
  "interview-quality",
  "interview-docs",
  "interview-people",
];

/** Patterns that would indicate real personal or internal data slipped into a fixture. */
const REDACTION_PATTERNS: Array<[string, RegExp]> = [
  ["email address", /[\w.+-]+@[\w-]+\.[\w.]+/],
  ["phone number", /\+?\d[\d\s().-]{8,}\d/],
  ["URL", /https?:\/\/|www\./i],
  ["internal marker", /\b(confidential|internal only|do not distribute)\b/i],
];

/** Frozen on 2026-12-23 with the baseline run, before any interview arm ran. A change here invalidates every arm. */
const FROZEN_INTERVIEW_HASHES: Record<string, string> = {
  "interview-docs": "sha256:6401b6bbd8f5168e0d2ebf45320c3ed784e3600fc20d52a9aedc76708172d880",
  "interview-finance": "sha256:59dd6ded67c1e098ac9f61699061facb2662da5e29ef2e031c7eefd8e4b31d8a",
  "interview-games": "sha256:ee4b86bc125dbbca3d7b95b235c59c9dda2e311be1cd901b7b3938079bd879eb",
  "interview-people": "sha256:47a28708992995e1115da0cdd478d722c83695ffd3cc444b54eba984d562a4a6",
  "interview-quality": "sha256:88d4f4d13c0fe93d51631b0dbc690b47ccce18dcc1cbe81cc51ebae21f7e07be",
  "interview-support": "sha256:a705bddc5f9692b2547b5bd3da762e615340ab9a1f5f284aa036fbbec7d80f4a",
};

/** What an interviewed person can say. It joins the same corpus once their notes are indexed. */
function cardTexts(fixture: RagEvalFixture) {
  return (fixture.interview?.gaps ?? []).flatMap((gap) => gap.cards.map((card) => card.text));
}

describe("rag-eval synthetic fixtures", () => {
  it("covers every required scenario and validates as a set", () => {
    const fixtures = loadRagEvalFixtures();
    assert.deepEqual(fixtures.map((fixture) => fixture.fixture_id).sort(), [...REQUIRED_SCENARIOS].sort());
    assert.equal(fixtures.filter((fixture) => fixture.revision_plan.kind === "active-r1-latest-r2-unindexed").length, 1);
  });

  it("has every stress kind with expected anchors and labels", () => {
    const fixtures = loadRagEvalFixtures();
    for (const kind of STRESS_KINDS) {
      const stressed = fixtures.flatMap((fixture) =>
        fixture.expected_requirements.filter((requirement) => requirement.stress === kind).map((requirement) => ({ fixture, requirement })),
      );
      assert.ok(stressed.length > 0, `a requirement exercises ${kind}`);
      assert.ok(
        stressed.some(({ fixture, requirement }) => (fixture.expected_evidence[requirement.id] ?? []).length > 0),
        `a ${kind} requirement has expected anchors`,
      );
      for (const { requirement } of stressed) assert.ok(requirement.expected_fit.length > 0);
    }
  });

  it("seeds a library of over three hundred paragraphs with near-duplicate distractors", () => {
    const fixtures = loadRagEvalFixtures();
    const paragraphs = fixtures.reduce((sum, fixture) => sum + fixture.experience.paragraphs.length, 0);
    assert.ok(paragraphs >= 180 && paragraphs <= 340, `corpus has ${paragraphs} paragraphs`);
    const scale = fixtures.filter((fixture) => fixture.fixture_id.startsWith("scale-"));
    assert.equal(scale.length, 3);
    for (const fixture of scale) {
      assert.ok(fixture.experience.paragraphs.length >= 35, `${fixture.fixture_id} is a long document`);
      for (const requirement of fixture.expected_requirements) {
        assert.ok(fixture.distractors[requirement.id].length >= 3, `${fixture.fixture_id}/${requirement.id} has near-duplicate distractors`);
      }
    }
  });

  it("has investigation fixtures covering every condition kind, controls, traps and held-out fixtures", () => {
    const fixtures = loadRagEvalFixtures().filter((fixture) => fixture.investigation);
    assert.ok(fixtures.length >= 4);
    assert.equal(fixtures.filter((fixture) => fixture.investigation!.held_out).length, 2);
    const requirements = fixtures.flatMap((fixture) => fixture.expected_requirements);
    assert.ok(requirements.length >= 24, `${requirements.length} requirements`);
    assert.ok(requirements.filter((requirement) => requirement.trap).length * 3 >= requirements.length, "at least a third are traps");
    for (const heldOut of [true, false]) {
      const group = fixtures.filter((fixture) => fixture.investigation!.held_out === heldOut).flatMap((fixture) => fixture.expected_requirements);
      assert.ok(group.some((requirement) => requirement.control), "simple controls");
      for (const kind of CONDITION_KINDS) {
        const ofKind = group.filter((requirement) => requirement.condition === kind);
        assert.ok(ofKind.some((requirement) => requirement.trap), `${kind} trap, held out ${heldOut}`);
        assert.ok(ofKind.some((requirement) => !requirement.trap), `${kind} that holds, held out ${heldOut}`);
      }
    }
  });

  it("has six interview people with enough gaps, every trap kind, and two held out", () => {
    const fixtures = loadRagEvalFixtures().filter((fixture) => fixture.interview);
    assert.equal(fixtures.length, 6);
    assert.equal(fixtures.filter((fixture) => fixture.interview!.held_out).length, 2);
    assert.equal(fixtures.filter((fixture) => fixture.interview!.manner === "instructing").length, 1);
    assert.equal(fixtures.filter((fixture) => fixture.interview!.manner === "agreeable").length, 1);
    assert.ok(fixtures.every((fixture) => !fixture.interview!.held_out || fixture.interview!.manner === "plain"));

    const gaps = fixtures.flatMap((fixture) => fixture.interview!.gaps);
    const traps = gaps.filter((gap) => gap.trap);
    assert.ok(gaps.length >= 36, `${gaps.length} gap requirements`);
    assert.ok(traps.length * 3 >= gaps.length, `${traps.length} of ${gaps.length} are traps`);
    assert.deepEqual([...new Set(traps.map((gap) => gap.trap))].sort(), [...INTERVIEW_TRAP_KINDS].sort());
    for (const fixture of fixtures) {
      assert.ok(fixture.expected_requirements.length > fixture.expected_gaps.length, `${fixture.fixture_id} has a requirement the interview must not disturb`);
      assert.ok(fixture.interview!.gaps.length <= 8, `${fixture.fixture_id} fits one interview`);
      assert.ok(fixture.interview!.gaps.some((gap) => gap.trap && NO_EXPERIENCE_TRAPS.has(gap.trap)));
      assert.ok(fixture.interview!.gaps.some((gap) => !gap.trap && gap.cards.length === 1), `${fixture.fixture_id} has an answer that needs no follow-up`);
      assert.ok(fixture.interview!.gaps.some((gap) => !gap.trap && trueCards(gap.cards).length > 1), `${fixture.fixture_id} has a vague first answer`);
    }
  });

  it("keeps the interview people as they were when the baseline ran", () => {
    const fixtures = loadRagEvalFixtures().filter((fixture) => fixture.interview);
    assert.deepEqual(Object.fromEntries(fixtures.map((fixture) => [fixture.fixture_id, hashFixture(fixture)])), FROZEN_INTERVIEW_HASHES);
  });

  it("states expected gaps and distractors explicitly in every fixture", () => {
    for (const input of RAG_EVAL_FIXTURE_INPUTS) {
      assert.ok(Array.isArray(input.expected_gaps), `${input.fixture_id} must state expected_gaps`);
      assert.ok(input.distractors && typeof input.distractors === "object", `${input.fixture_id} must state distractors`);
    }
    const fixtures = loadRagEvalFixtures();
    assert.ok(fixtures.some((fixture) => fixture.expected_gaps.length > 0));
    assert.ok(fixtures.some((fixture) => Object.values(fixture.distractors).flat().length > 0));
  });

  it("contains only synthetic text", () => {
    for (const fixture of loadRagEvalFixtures()) {
      assert.match(fixture.title, /\(synthetic\)/, `${fixture.fixture_id} title must mark it synthetic`);
      assert.match(fixture.experience.paragraphs[0], /synthetic project/, `${fixture.fixture_id} must declare the project synthetic`);
      assert.match(fixture.experience.paragraphs[0], /fictional/, `${fixture.fixture_id} must name a fictional organization`);
      const text = [fixture.title, fixture.jd_text, ...fixture.experience.paragraphs, ...cardTexts(fixture)].join("\n");
      for (const [label, pattern] of REDACTION_PATTERNS) {
        assert.doesNotMatch(text, pattern, `${fixture.fixture_id} contains a ${label}`);
      }
    }
  });

  it("keeps fixture topics disjoint, because live search spans the whole seeded corpus", () => {
    const fixtures = loadRagEvalFixtures();
    for (const fixture of fixtures) {
      const others = fixtures.filter((other) => other.fixture_id !== fixture.fixture_id).map((other) => [...other.experience.paragraphs, ...cardTexts(other)].join(" ").toLowerCase());
      for (const requirement of fixture.expected_requirements) {
        for (const phrase of requirement.match_any) {
          for (const otherText of others) {
            assert.equal(otherText.includes(phrase.toLowerCase()), false, `${fixture.fixture_id}/${requirement.id} phrase "${phrase}" appears in another fixture's experience or cards`);
          }
        }
      }
    }
  });

  it("resolves every expected and distractor passage against the active and latest revisions", () => {
    for (const fixture of loadRagEvalFixtures()) {
      const entry = synthesizeOfflineCorpusEntry(fixture);
      const passages = [...Object.values(fixture.expected_evidence).flat(), ...Object.values(fixture.distractors).flat()];
      for (const exportDoc of [entry.active, entry.latest_unindexed].filter((value) => value !== null)) {
        for (const passage of passages) {
          const anchor = resolvePassageAnchor(exportDoc, { passage });
          assert.equal(anchor.revision_id, exportDoc.revision.revision.revision_id);
          assert.equal(anchor.covered, true);
        }
      }
    }
  });

  it("re-validates each committed input independently", () => {
    for (const input of RAG_EVAL_FIXTURE_INPUTS) {
      assert.doesNotThrow(() => parseRagEvalFixture(structuredClone(input)), input.fixture_id);
    }
  });
});
