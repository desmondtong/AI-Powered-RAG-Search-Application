import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { EvidenceKindSchema, ExperienceTypeSchema } from "../experience/contracts";
import {
  JD_FIT_EVIDENCE_KINDS,
  JD_FIT_EXPERIENCE_TYPES,
  JdFitAssessmentSchema,
  JdFitCitationSchema,
  JdFitError,
  JdFitRequestSchema,
  JdFitResponseSchema,
  parseJdFitRequest,
  type JdFitResponse,
} from "./contracts";

export function validResponseFixture(): JdFitResponse {
  return {
    status: "evaluated",
    requirements: [
      { requirement_id: "R1", text: "Build REST APIs in TypeScript", importance: "required", retrieval_query: "TypeScript REST API", category: "technical-skill", key_terms: [], years: null, linked_conditions: false },
      { requirement_id: "R2", text: "Kubernetes operations", importance: "preferred", retrieval_query: "Kubernetes", category: "technical-skill", key_terms: [], years: null, linked_conditions: false },
    ],
    assessments: [
      {
        requirement_id: "R1",
        fit: "strong",
        rationale: "E1 shows the candidate built TypeScript REST APIs.",
        downgraded: false,
        citations: [
          {
            evidence_handle: "E1",
            source_id: "11111111-1111-4111-8111-111111111111",
            source_file_name: "experience.docx",
            revision_id: "22222222-2222-4222-8222-222222222222",
            approved_content_hash: "sha256:abc",
            logical_experience_id: "exp-atlas",
            logical_parent_id: "exp-atlas:parent-1",
            logical_chunk_id: "exp-atlas:chunk-1",
            evidence_logical_ids: ["exp-atlas:ev-1"],
            experience_title: "Project Atlas",
            experience_type: "project",
            evidence_kinds: ["contribution"],
            source_span: { block_id: "b1", start: 0, end: 40 },
            quote: "Built TypeScript REST APIs for billing.",
          },
        ],
      },
      { requirement_id: "R2", fit: "missing", rationale: "No retrieved evidence mentions Kubernetes.", downgraded: false, citations: [] },
    ],
    gaps: [{ requirement_id: "R2", text: "Kubernetes operations", importance: "preferred", fit: "missing" }],
    investigations: [],
    diagnostics: {
      model: "gemini-flash-lite-latest",
      requirement_prompt_version: "jd-fit-requirements-v1",
      report_prompt_version: "jd-fit-report-v1",
      validation_version: "jd-fit-validation-v1",
      deadline_ms: 120000,
      max_output_tokens: 16384,
      requirement_count: 2,
      retrieval: {
        version: "hybrid-rrf-v1",
        search_depth: 30,
        key_term_count: 0,
        match_count: 8,
        match_threshold: -1,
        concurrency: 4,
        retrieved_count: 1,
        deduped_evidence_count: 1,
        context_evidence_count: 1,
        trimmed_evidence_count: 0,
        context_characters: 40,
        context_character_budget: 16000,
        context_truncated: false,
        facts_version: "jd-fit-facts-v1",
        fact_count: 0,
        batch_count: 1,
        experiences_selected: 1,
        whole_experiences: 1,
        partial_experiences: 0,
        passages_expanded: 0,
        stale_experience_count: 0,
        batch_context_characters: [40],
      },
      generation: { requirement_repair_attempted: false, report_generated: true, report_repair_attempted: false },
      validation: { downgraded_claim_count: 0, removed_citation_count: 0 },
      investigation: null,
    },
  };
}

describe("JD-fit contracts", () => {
  it("accepts a valid cited report", () => {
    assert.equal(JdFitResponseSchema.safeParse(validResponseFixture()).success, true);
  });

  it("rejects numeric fit scores", () => {
    const withScore = { ...validResponseFixture(), score: 87 };
    assert.equal(JdFitResponseSchema.safeParse(withScore).success, false);
    const assessmentWithScore = { ...validResponseFixture().assessments[0], fit_score: 0.9 };
    assert.equal(JdFitAssessmentSchema.safeParse(assessmentWithScore).success, false);
  });

  it("rejects unsupported fit labels", () => {
    const response = validResponseFixture();
    const bad = { ...response, assessments: [{ ...response.assessments[0], fit: "excellent" }, response.assessments[1]] };
    assert.equal(JdFitResponseSchema.safeParse(bad).success, false);
  });

  it("rejects malformed citations and uncited positive claims", () => {
    const response = validResponseFixture();
    const malformed = {
      ...response.assessments[0],
      citations: [{ ...response.assessments[0].citations[0], source_span: { block_id: "b1", start: 10, end: 5 } }],
    };
    assert.equal(JdFitAssessmentSchema.safeParse(malformed).success, false);
    const badHandle = { ...response.assessments[0], citations: [{ ...response.assessments[0].citations[0], evidence_handle: "chunk-uuid" }] };
    assert.equal(JdFitAssessmentSchema.safeParse(badHandle).success, false);
    assert.equal(JdFitAssessmentSchema.safeParse({ ...response.assessments[0], citations: [] }).success, false);
    assert.equal(
      JdFitAssessmentSchema.safeParse({ ...response.assessments[1], citations: response.assessments[0].citations }).success,
      false,
    );
  });

  it("requires citation context labels and accepts unresolved ones", () => {
    const citation = validResponseFixture().assessments[0].citations[0];
    assert.equal(JdFitCitationSchema.safeParse(citation).success, true);
    for (const field of ["experience_title", "experience_type", "evidence_kinds"] as const) {
      const without: Record<string, unknown> = { ...citation };
      delete without[field];
      assert.equal(JdFitCitationSchema.safeParse(without).success, false, `${field} is required`);
    }
    const unresolved = { ...citation, experience_title: null, experience_type: "general-experience", evidence_kinds: [] };
    assert.equal(JdFitCitationSchema.safeParse(unresolved).success, true);
    assert.equal(JdFitCitationSchema.safeParse({ ...citation, experience_title: "" }).success, false);
    assert.equal(JdFitCitationSchema.safeParse({ ...citation, experience_type: "job" }).success, false);
    assert.equal(JdFitCitationSchema.safeParse({ ...citation, evidence_kinds: ["skill"] }).success, false);
  });

  it("keeps citation label enums in step with the ingestion contracts", () => {
    assert.deepEqual([...JD_FIT_EXPERIENCE_TYPES], ExperienceTypeSchema.options);
    assert.deepEqual([...JD_FIT_EVIDENCE_KINDS], EvidenceKindSchema.options);
  });

  it("accepts every ingestion experience type and evidence kind in a citation label", () => {
    const citation = validResponseFixture().assessments.flatMap((assessment) => assessment.citations)[0];
    assert.ok(citation, "fixture has a citation");
    for (const experienceType of ExperienceTypeSchema.options) {
      assert.equal(JdFitCitationSchema.safeParse({ ...citation, experience_type: experienceType }).success, true, experienceType);
    }
    assert.equal(JdFitCitationSchema.safeParse({ ...citation, evidence_kinds: [...EvidenceKindSchema.options] }).success, true);
  });

  it("opens a report stored before investigation existed", () => {
    const stored = JSON.parse(JSON.stringify(validResponseFixture()));
    delete stored.investigations;
    delete stored.diagnostics.investigation;
    const parsed = JdFitResponseSchema.parse(stored);
    assert.deepEqual(parsed.investigations, []);
    assert.equal(parsed.diagnostics.investigation, null);
  });

  it("accepts an investigation trail and rejects passage text, a repeated requirement, or a label it does not explain", () => {
    const step = { tool: "search_evidence" as const, detail: "container orchestration", result_count: 3 };
    const investigation = { requirement_id: "R2", trigger: "not-strong" as const, first_fit: "missing" as const, final_fit: "missing" as const, outcome: "accepted" as const, steps: [step] };
    const withTrail = (investigations: unknown[]) => JdFitResponseSchema.safeParse({ ...validResponseFixture(), investigations }).success;
    assert.equal(withTrail([investigation]), true);
    assert.equal(withTrail([{ ...investigation, steps: [{ ...step, passage: "Built it." }] }]), false);
    assert.equal(withTrail([{ ...investigation, reasoning: "I think so." }]), false);
    assert.equal(withTrail([investigation, investigation]), false);
    assert.equal(withTrail([{ ...investigation, requirement_id: "R9" }]), false);
    assert.equal(withTrail([{ ...investigation, final_fit: "partial" }]), false);
    assert.equal(withTrail([{ ...investigation, first_fit: "partial", outcome: "failed" }]), false);
    assert.equal(withTrail([{ ...investigation, first_fit: "partial" }]), true);
  });

  it("requires gaps to mirror weak and missing assessments", () => {
    assert.equal(JdFitResponseSchema.safeParse({ ...validResponseFixture(), gaps: [] }).success, false);
  });

  it("requires JD text and rejects unknown request fields such as sourceIds", () => {
    assert.equal(JdFitRequestSchema.safeParse({ jdText: "Senior engineer" }).success, true);
    assert.throws(() => parseJdFitRequest({}), (error: unknown) => error instanceof JdFitError && error.code === "invalid-request");
    assert.throws(() => parseJdFitRequest("text"), (error: unknown) => error instanceof JdFitError && error.code === "invalid-request");
    assert.throws(
      () => parseJdFitRequest({ jdText: "Senior engineer", sourceIds: [] }),
      (error: unknown) =>
        error instanceof JdFitError && error.code === "unsupported-request-field" && error.status === 400,
    );
  });
});
