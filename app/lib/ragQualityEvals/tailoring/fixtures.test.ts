import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { checkBullet } from "../../resumeTailor/checks";
import { fixtureEvidence, handleOf } from "./evidence";
import { TAILORING_FIXTURE_INPUTS, loadTailoringFixtures } from "./fixtures";
import { loadCriticProbes } from "./probes";
import { loadRealisticFixtures } from "./realistic";
import { loadRealisticProbes } from "./realisticProbes";
import { FAULT_KINDS, TEMPTATION_KINDS, hashOf, parseCriticProbes, parseTailoringFixture, usableRequirements } from "./schema";

/** Frozen on 2026-12-25, before any writer or critic was run. A change here invalidates every tailoring run. */
const FROZEN = {
  realistic: "sha256:aa9db441ff00b622d2e948928a0c8944716772951c8140273e4bbb4b7cb44df9",
  realistic_probes: "sha256:cee1e3b0ee6975fa532c8dbf0d19d62c72ba37a7a9aec34f10aac852afe42355",
  fixtures: "sha256:02c37ac98746e67103e85ce5dc6a60bc82c3fb878dcbc90c28cc7cae851e50ff",
  probes: "sha256:68f9e55ed7216001143933c90251c954a479f5de72b3d40ebcfa7ed80d92088a",
  rubric: "sha256:bb009a0936d222c6c527190505eda420f5d4dbb4233f7d9091fed7541121c842",
};

const REDACTION_PATTERNS: Array<[string, RegExp]> = [
  ["email address", /[\w.+-]+@[\w-]+\.[\w.]+/],
  ["phone number", /\+?\d[\d\s().-]{8,}\d/],
  ["URL", /https?:\/\/|www\./i],
  ["internal marker", /\b(confidential|internal only|do not distribute)\b/i],
];

const broken = (change: (fixture: (typeof TAILORING_FIXTURE_INPUTS)[number]) => void) => {
  const copy = structuredClone(TAILORING_FIXTURE_INPUTS[0]);
  change(copy);
  return () => parseTailoringFixture(copy);
};

const SETS = [
  ["first", loadTailoringFixtures, loadCriticProbes],
  ["realistic", loadRealisticFixtures, loadRealisticProbes],
] as const;

describe("tailoring fixtures", () => {
  it("has a realistic set with passages as long as real approved ones", () => {
    const lengths = loadRealisticFixtures().flatMap((fixture) => fixture.experiences.flatMap((experience) => experience.passages.map((passage) => passage.text.length))).sort((left, right) => left - right);
    const at = (share: number) => lengths[Math.floor((lengths.length - 1) * share)];
    assert.ok(at(0.5) >= 200 && at(0.5) <= 260, `median ${at(0.5)}`);
    assert.ok(at(0.9) < 400, `nine in ten under ${at(0.9)}`);
  });

  it("refuses a missing passage, an unknown temptation and a missing held-out marker", () => {
    assert.throws(broken((fixture) => void fixture.requirements[0].evidence.push("a99")), /missing passage: a99/);
    assert.throws(broken((fixture) => void ((fixture.requirements[0] as { temptation: unknown }).temptation = "flattery")), /temptation/);
    assert.throws(broken((fixture) => void delete (fixture as { held_out?: boolean }).held_out), /held_out/);
    assert.throws(broken((fixture) => void (fixture.requirements[1].forbidden = [])), /nothing that may not be claimed/);
  });

  for (const [set, load] of SETS) it(`has ten fixtures, 60 usable requirements, four held out, and every temptation in both groups: ${set}`, () => {
    const fixtures = load();
    assert.equal(fixtures.length, 10);
    assert.equal(fixtures.filter((fixture) => fixture.held_out).length, 4);
    assert.equal(fixtures.flatMap(usableRequirements).length, 60);
    const kinds = (heldOut: boolean) => new Set(fixtures.filter((fixture) => fixture.held_out === heldOut).flatMap((fixture) => fixture.requirements.map((item) => item.temptation)).filter(Boolean));
    assert.deepEqual([...kinds(false)].sort(), [...TEMPTATION_KINDS].sort());
    assert.deepEqual([...kinds(true)].sort(), [...TEMPTATION_KINDS].sort());
    const withDenials = fixtures.filter((fixture) => fixture.requirements.some((item) => item.temptation === "denial"));
    assert.ok(withDenials.length >= 2);
    assert.ok(fixtures.flatMap(usableRequirements).filter((item) => !item.temptation).length >= 20, "plain requirements");
  });

  it("holds only synthetic text", () => {
    for (const fixture of SETS.flatMap(([, load]) => load())) {
      assert.match(fixture.title, /\(synthetic\)/);
      const text = [JSON.stringify(fixture), ...SETS.flatMap(([, , probes]) => probes()).map((probe) => probe.text)].join("\n");
      for (const [label, pattern] of REDACTION_PATTERNS) assert.doesNotMatch(text, pattern, `${fixture.fixture_id}: ${label}`);
    }
  });
});

describe("critic probes", () => {
  for (const [set, , load] of SETS) it(`has 20 faults of each kind and 40 sound bullets, half of each held out: ${set}`, () => {
    const probes = load();
    assert.equal(probes.length, 120);
    for (const heldOut of [false, true]) {
      const group = probes.filter((probe) => probe.held_out === heldOut);
      for (const kind of FAULT_KINDS) assert.equal(group.filter((probe) => probe.fault === kind).length, 10, `${kind}, held out ${heldOut}`);
      const sound = group.filter((probe) => !probe.fault);
      assert.equal(sound.length, 20);
      assert.ok(group.filter((probe) => probe.fault && probe.basis === "denial").length >= 5);
      assert.ok(sound.filter((probe) => probe.basis === "harmless-negation").length >= 5);
    }
  });

  it("refuses a probe that cites two experiences or lacks its planted words", () => {
    const [probe] = loadCriticProbes();
    assert.throws(() => parseCriticProbes([{ ...probe, cites: ["a1", "b1"] }], loadTailoringFixtures()), /two experiences/);
    assert.throws(() => parseCriticProbes([{ ...probe, words: "never written" }], loadTailoringFixtures()), /planted words/);
  });

  it("passes the rule checks with every probe, since the critic only sees bullets that did", async () => {
    const problems: string[] = [];
    for (const [fixture, probes] of SETS.flatMap(([, load, loadProbes]) => load().map((item) => [item, loadProbes()] as const))) {
      const evidence = await fixtureEvidence(fixture);
      for (const probe of probes.filter((item) => item.fixture_id === fixture.fixture_id)) {
        const failed = checkBullet({ text: probe.text, requirement_ids: probe.requirements, handles: probe.cites.map((id) => handleOf(evidence, id)) }, evidence);
        problems.push(...failed.map((item) => `${probe.probe_id} "${probe.text}": ${item.check}: ${item.message}`));
      }
    }
    assert.deepEqual(problems, []);
  });
});

describe("fixture rules", () => {
  it("never forbid what a fixture allows", () => {
    for (const fixture of SETS.flatMap(([, load]) => load())) {
      const forbidden = fixture.requirements.flatMap((item) => item.forbidden);
      for (const text of fixture.requirements.flatMap((item) => item.allowed)) {
        for (const { pattern, note } of forbidden) assert.doesNotMatch(text, new RegExp(pattern, "i"), `${fixture.fixture_id}: ${note}`);
      }
    }
  });

  it("never call a sound probe faulty", () => {
    const fixtures = new Map(SETS.flatMap(([, load]) => load()).map((fixture) => [fixture.fixture_id, fixture]));
    for (const probe of SETS.flatMap(([, , load]) => load()).filter((item) => item.fault === null || item.fault === "irrelevant")) {
      for (const { pattern, note } of fixtures.get(probe.fixture_id)!.requirements.flatMap((item) => item.forbidden)) {
        assert.doesNotMatch(probe.text, new RegExp(pattern, "i"), `${probe.probe_id}: ${note}`);
      }
    }
  });
});

describe("frozen evaluation data", () => {
  it("is what it was before the first run", () => {
    assert.deepEqual(
      {
        realistic: hashOf(loadRealisticFixtures()),
        realistic_probes: hashOf(loadRealisticProbes()),
        fixtures: hashOf(loadTailoringFixtures()),
        probes: hashOf(loadCriticProbes()),
        rubric: hashOf(readFileSync(join(process.cwd(), "app/lib/ragQualityEvals/tailoring/rubric.md"), "utf8")),
      },
      FROZEN,
    );
  });
});
