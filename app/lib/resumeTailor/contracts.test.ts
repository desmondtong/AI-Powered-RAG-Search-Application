import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { JdFitDeadline } from "../jdFit/generation";
import { resumeTailorEnabled, resumeTailorSettings } from "./config";
import { ResumeTailorError, TailorResponseSchema, buildTailorRequest, parseTailorRequest } from "./contracts";
import { loadTailorEvidence } from "./evidence";
import { TEST_REVISION, testReads, testRequest } from "./testing";

const code = (expected: string) => (error: unknown) => error instanceof ResumeTailorError && error.code === expected;
const deadline = () => new JdFitDeadline(1_000);

describe("tailoring request", () => {
  it("accepts references and refuses passage text, labels or a workspace", () => {
    const request = testRequest([{ cites: ["job-1"] }]);
    assert.deepEqual(parseTailorRequest(request), request);
    assert.throws(() => parseTailorRequest({ ...request, workspace_id: "w" }), code("unsupported-request-field"));
    const quoted = structuredClone(request) as { requirements: Array<{ evidence: Array<Record<string, unknown>> }> };
    quoted.requirements[0].evidence[0].quote = "Invented words";
    assert.throws(() => parseTailorRequest(quoted), (error: unknown) => code("unsupported-request-field")(error) && /quote/.test((error as Error).message));
  });

  it("refuses too many requirements, long text, too many terms, weak labels and repeated IDs", () => {
    const [requirement] = testRequest([{ cites: ["job-1"] }]).requirements;
    for (const requirements of [
      Array.from({ length: 41 }, (_, index) => ({ ...requirement, requirement_id: `R${index + 1}` })),
      [{ ...requirement, text: "x".repeat(501) }],
      [{ ...requirement, key_terms: ["a", "b", "c", "d", "e", "f"] }],
      [{ ...requirement, fit: "weak" }],
      [requirement, requirement],
      "none",
    ]) {
      assert.throws(() => parseTailorRequest({ requirements }), code("invalid-request"));
    }
    assert.throws(() => parseTailorRequest(null), code("invalid-request"));
  });

  it("is built from the strong and partial requirements of a report", () => {
    const citation = { revision_id: TEST_REVISION, logical_experience_id: "job", logical_chunk_id: "job-1", quote: "secret" };
    const fits = ["strong", "partial", "weak", "missing"] as const;
    const report = {
      requirements: fits.map((_, index) => ({ requirement_id: `R${index + 1}`, text: "Text", importance: "required", key_terms: ["Java"], retrieval_query: "q", category: "technical-skill", years: null, linked_conditions: false })),
      assessments: fits.map((fit, index) => ({ requirement_id: `R${index + 1}`, fit, rationale: "r", citations: fit === "missing" ? [] : [citation, citation], downgraded: false })),
    } as unknown as Parameters<typeof buildTailorRequest>[0];
    const request = buildTailorRequest(report);
    assert.deepEqual(request.requirements.map((item) => [item.requirement_id, item.fit, item.evidence.length]), [["R1", "strong", 1], ["R2", "partial", 1]]);
    assert.doesNotMatch(JSON.stringify(request), /secret/);
    assert.deepEqual(parseTailorRequest(request), request);
    assert.deepEqual(buildTailorRequest(report, ["R2", "R3"]).requirements.map((item) => item.requirement_id), ["R2"]);
  });
});

describe("tailoring response", () => {
  const response = (bullets: unknown[], left_out: unknown[] = []) => ({
    status: "tailored",
    completion: "complete",
    bullets,
    left_out,
    uncovered_requirement_ids: [],
    stale_reference_count: 0,
    rounds: [],
    diagnostics: { versions: { writer: "w", critic: "c", checks: "k" }, models: { writer: "m", critic: "m" }, counts: { model_calls: 0, usable_requirements: 0, passages: 0, failed_reviews: 0 }, tokens: { input: 0, output: 0 }, duration_ms: 0 },
  });
  it("refuses a ready bullet without a citation, and one that was also left out", async () => {
    const { passages } = await loadTailorEvidence(testRequest([{ cites: ["job-1"] }]), testReads([{ id: "job", passages: [{ text: "Cut costs." }] }]), deadline());
    const bullet = { bullet_id: "B1", text: "Cut costs.", requirement_ids: ["R1"], attribution: "individual", experience_title: "Checkout Work", citations: [passages[0].citation], rounds: 1 };
    assert.equal(TailorResponseSchema.safeParse(response([bullet])).success, true);
    assert.equal(TailorResponseSchema.safeParse(response([{ ...bullet, citations: [] }])).success, false);
    assert.equal(TailorResponseSchema.safeParse(response([bullet], [{ bullet_id: "B1", text: "x", requirement_ids: [], reason: "inflated", objections: [] }])).success, false);
  });
});

describe("tailoring settings", () => {
  it("is off unless switched on, and reads each limit from its variable", () => {
    assert.equal(resumeTailorEnabled({ RESUME_TAILOR: "on" }), true);
    assert.equal(resumeTailorEnabled({ RESUME_TAILOR: " OFF " }), false);
    const settings = resumeTailorSettings({ RESUME_TAILOR_MODEL: "w", RESUME_TAILOR_REVISIONS: "0", RESUME_TAILOR_DEADLINE_MS: "5000" });
    assert.deepEqual(settings, { writerModel: "w", criticModel: "w", revisions: 0, deadlineMs: 5000 });
    assert.equal(resumeTailorSettings({ RESUME_TAILOR_REVISIONS: "many" }).revisions, 2);
  });
});

describe("evidence loading", () => {
  const job = {
    id: "job",
    passages: [{ text: "Wrote the parser." }, { text: "Two of us did the review.", attribution: "team" as const }, { text: "Will move it to the cloud.", status: "planned" as const }],
  };

  it("reads whole experiences, marks what was cited and drops planned work", async () => {
    const evidence = await loadTailorEvidence(testRequest([{ cites: ["job-1"] }]), testReads([job]), deadline());
    assert.deepEqual(evidence.passages.map((passage) => [passage.handle, passage.text, passage.attribution]), [["E1", "Wrote the parser.", ["individual"]], ["E2", "Two of us did the review.", ["team"]]]);
    assert.deepEqual(evidence.requirements.map((item) => item.handles), [["E1"]]);
    assert.equal(evidence.passages[0].citation.quote, "Wrote the parser.");
    assert.equal(evidence.stale_reference_count, 0);
  });

  it("leaves out a requirement whose evidence is only planned", async () => {
    const evidence = await loadTailorEvidence(testRequest([{ cites: ["job-3"] }]), testReads([job]), deadline());
    assert.deepEqual([evidence.requirements, evidence.passages, evidence.stale_reference_count], [[], [], 0]);
  });

  it("counts stale references and those the workspace may not read, and uses none of them", async () => {
    const stale = await loadTailorEvidence(testRequest([{ cites: ["job-1", "job-2"] }]), testReads([job], { active: false }), deadline());
    assert.deepEqual([stale.requirements.length, stale.stale_reference_count], [0, 2]);
    const elsewhere = "33333333-3333-4333-8333-333333333333";
    const mixed = await loadTailorEvidence(testRequest([{ cites: ["job-1"] }, { cites: ["other-1"], revision: elsewhere }]), testReads([job]), deadline());
    assert.deepEqual([mixed.requirements.map((item) => item.requirement_id), mixed.stale_reference_count], [["R1"], 1]);
  });

  it("keeps whole passages within the size limit, cited ones first", async () => {
    const long = { id: "job", passages: Array.from({ length: 6 }, (_, index) => ({ text: `${index + 1} ${"x".repeat(98)}` })) };
    const evidence = await loadTailorEvidence(testRequest([{ cites: ["job-5"] }, { cites: ["job-6"] }]), testReads([long]), deadline(), 250);
    assert.deepEqual(evidence.passages.map((passage) => passage.text[0]), ["5", "6"]);
    assert.ok(evidence.passages.every((passage) => passage.text.length === 100));
  });

  it("stops when the approved context cannot be read, instead of guessing whose work it was", async () => {
    const failing = { ...testReads([job]), labelLookup: async () => { throw new Error("secret detail"); } };
    await assert.rejects(loadTailorEvidence(testRequest([{ cites: ["job-1"] }]), failing, deadline()), (error: unknown) => code("evidence-unavailable")(error) && !/secret/.test((error as Error).message));
  });
});
