import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ActiveApprovedContentRow } from "../experience/approvedSearch";
import type { JdFitRequirement } from "./contracts";
import { computeEducationFact, computeFacts, computeYearsFact, factPassages, mergedMonths, needsFacts, parsePeriodBound, periodInterval } from "./facts";
import { makeHit } from "./testFixtures";

const NOW = Date.UTC(2026, 11, 2);
const TODAY = 2026 * 12 + 11;

function yearsRequirement(term: string, minimum: number): JdFitRequirement {
  return { requirement_id: "R1", text: `${minimum}+ years of ${term}`, importance: "required", retrieval_query: term, category: "years-of-experience", key_terms: [term], years: { term, minimum }, linked_conditions: false };
}

function period(start: string | null, end: string | null, precision: string) {
  return { start: { value: start, source_refs: [] }, end: { value: end, source_refs: [] }, precision };
}

function experience(id: string, options: { type?: string; technologies?: string[]; skills?: string[][]; period?: ReturnType<typeof period>; title?: string }) {
  return {
    logical_id: id,
    type: options.type ?? "project",
    title: { value: options.title ?? id, source_refs: [] },
    organization: { value: `${id} org`, source_refs: [] },
    period: options.period ?? period(null, null, "unknown"),
    technologies: { value: options.technologies ?? [], source_refs: [] },
    evidence_items: (options.skills ?? []).map((skills, index) => ({ logical_id: `${id}:ev-${index + 1}`, skills })),
  };
}

function record(experiences: unknown[], sourceId = "s1", revisionId = "r1"): ActiveApprovedContentRow {
  return { source_id: sourceId, revision_id: revisionId, approved_content_hash: `sha256:${revisionId}`, approved_json: { experiences } };
}

describe("JD-fit computed facts: periods", () => {
  it("parses year, month and quarter bounds and treats an ongoing end as the evaluation month", () => {
    assert.equal(parsePeriodBound("2019", "year", "start", TODAY), 2019 * 12);
    assert.equal(parsePeriodBound("2019", "year", "end", TODAY), 2019 * 12 + 11);
    for (const value of ["2021-06", "06/2021", "Jun 2021", "June 2021", "jun. 2021"]) {
      assert.equal(parsePeriodBound(value, "month", "start", TODAY), 2021 * 12 + 5, value);
    }
    assert.equal(parsePeriodBound("Q3 2020", "quarter", "start", TODAY), 2020 * 12 + 6);
    assert.equal(parsePeriodBound("2020-Q3", "quarter", "end", TODAY), 2020 * 12 + 8);
    for (const value of ["Present", "current", "Ongoing", "now"]) assert.equal(parsePeriodBound(value, "month", "end", TODAY), TODAY, value);
    assert.equal(parsePeriodBound("Present", "month", "start", TODAY), null, "present is not a start");
  });

  it("returns null for label or unknown precision, unparseable values and reversed periods", () => {
    assert.equal(parsePeriodBound("Final year", "label", "start", TODAY), null);
    assert.equal(parsePeriodBound("2019", "unknown", "start", TODAY), null);
    assert.equal(parsePeriodBound("Spring 2019", "month", "start", TODAY), null);
    assert.equal(parsePeriodBound("13/2019", "month", "start", TODAY), null);
    assert.equal(periodInterval(period("2022", "2020", "year"), TODAY), null);
    assert.equal(periodInterval(period("2019", null, "year"), TODAY), null);
    assert.deepEqual(periodInterval(period("2026-06", "2027-03", "month"), TODAY), [2026 * 12 + 5, TODAY], "a future end is counted to today");
  });

  it("counts overlapping months once", () => {
    assert.equal(mergedMonths([[0, 35], [29, 59]]), 60);
    assert.equal(mergedMonths([[0, 11], [24, 35]]), 24);
    assert.equal(mergedMonths([]), 0);
  });
});

describe("JD-fit computed facts: years", () => {
  it("merges overlapping experiences naming the term (5.0 years, not 5.6) and keeps the backing evidence items", () => {
    const records = [
      record([
        experience("a", { skills: [["Python", "SQL"], ["Go"]], period: period("Jan 2019", "Dec 2021", "month") }),
        experience("b", { technologies: ["python"], period: period("Jun 2021", "Dec 2023", "month") }),
        experience("c", { technologies: ["Java"], period: period("2010", "2020", "year") }),
      ]),
    ];
    const fact = computeYearsFact(yearsRequirement("Python", 5), records, NOW)!;
    assert.equal(fact.total_years, 5);
    assert.equal(fact.counted_experience_count, 2);
    assert.equal(fact.unknown_period_count, 0);
    assert.deepEqual(fact.experiences.map((entry) => [entry.logical_experience_id, entry.evidence_logical_ids, entry.text_term]), [
      ["a", ["a:ev-1"], null],
      ["b", [], "Python"],
    ]);
  });

  it("excludes an imprecise period from the total and counts it as unknown", () => {
    const records = [
      record([
        experience("a", { technologies: ["Kotlin"], period: period("2020", "2022", "year") }),
        experience("b", { technologies: ["Kotlin"], period: period("Final year", "Final year", "label") }),
        experience("c", { technologies: ["Kotlin"], period: period("sometime", "later", "month") }),
      ]),
    ];
    const fact = computeYearsFact(yearsRequirement("Kotlin", 2), records, NOW)!;
    assert.equal(fact.total_years, 3);
    assert.equal(fact.unknown_period_count, 2);
    assert.deepEqual(fact.experiences.map((entry) => entry.counted), [true, false, false]);
  });

  it("counts an ongoing experience to the evaluation month", () => {
    const fact = computeYearsFact(yearsRequirement("Rust", 3), [record([experience("a", { technologies: ["Rust"], period: period("Dec 2024", "Present", "month") })])], NOW)!;
    assert.equal(fact.total_years, 2.1);
    assert.ok(fact.total_years < fact.minimum, "below the stated minimum");
  });

  it("matches terms exactly after case folding and whitespace collapse, across sources", () => {
    const records = [
      record([experience("a", { technologies: ["Google  Cloud"], period: period("2020", "2020", "year") })], "s1", "r1"),
      record([experience("b", { technologies: ["Google Cloud Run"], period: period("2021", "2021", "year") })], "s2", "r2"),
    ];
    const fact = computeYearsFact(yearsRequirement("google cloud", 1), records, NOW)!;
    assert.deepEqual(fact.experiences.map((entry) => entry.key), ["s1|r1|a"]);
    assert.equal(fact.total_years, 1);
  });

  it("only computes years for years-of-experience requirements with a term", () => {
    const requirement = { ...yearsRequirement("Python", 5), category: "technical-skill" as const };
    assert.equal(computeYearsFact(requirement, [], NOW), null);
    assert.equal(computeYearsFact({ ...yearsRequirement("Python", 5), years: null }, [], NOW), null);
    assert.equal(needsFacts([requirement]), false);
    assert.equal(needsFacts([yearsRequirement("Python", 5)]), true);
  });
});

describe("JD-fit computed facts: education and passages", () => {
  const records = [
    record([
      experience("degree", { type: "education", title: "BSc Computer Science" }),
      experience("job", { technologies: ["Python"], period: period("2020", "2021", "year") }),
    ]),
  ];
  const education: JdFitRequirement = { requirement_id: "R2", text: "Bachelor's degree in CS", importance: "required", retrieval_query: "degree", category: "education", key_terms: [], years: null, linked_conditions: false };

  it("lists every approved education experience", () => {
    const fact = computeEducationFact(education, records)!;
    assert.deepEqual(fact.experiences.map((entry) => [entry.title, entry.organization, entry.evidence_logical_ids]), [["BSc Computer Science", "degree org", null]]);
    assert.deepEqual(computeFacts([yearsRequirement("Python", 1), education], records, NOW).map((entry) => entry.kind), ["years", "education"]);
  });

  it("selects backing passages by evidence item, by term in text, or the whole experience", () => {
    const passages = [
      makeHit({ chunkRowId: "p1", text: "Built Python services.", logicalExperienceId: "a", evidenceLogicalIds: ["a:ev-1"] }),
      makeHit({ chunkRowId: "p2", text: "Led the team.", logicalExperienceId: "a", evidenceLogicalIds: ["a:ev-2"] }),
    ];
    const base = { key: "k", source_id: "s", revision_id: "r", logical_experience_id: "a", title: null, organization: null, counted: true };
    assert.deepEqual(factPassages({ ...base, evidence_logical_ids: ["a:ev-1"], text_term: null }, passages).map((hit) => hit.id), ["p1"]);
    assert.deepEqual(factPassages({ ...base, evidence_logical_ids: [], text_term: "python" }, passages).map((hit) => hit.id), ["p1"]);
    assert.deepEqual(factPassages({ ...base, evidence_logical_ids: [], text_term: "Kotlin" }, passages), []);
    assert.deepEqual(factPassages({ ...base, evidence_logical_ids: null, text_term: null }, passages).map((hit) => hit.id), ["p1", "p2"]);
  });
});
