import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { TAILORING } from "../experience/workspace/copy";
import type { JdFitRequirement } from "../jdFit/contracts";
import { LEFT_OUT_REASONS, TailorResponseSchema, type ReadyBullet, type TailorResponse } from "./contracts";
import { LEFT_OUT_TEXT, allBulletsText, canTailor, groupBullets, interpretTailorResponse, requirementsById, tailoringAnnouncement } from "./ui";

const CITATION: ReadyBullet["citations"][number] = {
  evidence_handle: "E1", source_id: "s", source_file_name: "Synthetic.docx", revision_id: "r", approved_content_hash: "sha256:synthetic", logical_experience_id: "a", logical_parent_id: "a:p", logical_chunk_id: "a:c",
  evidence_logical_ids: ["e"], experience_title: "Shop", experience_type: "project", evidence_kinds: ["contribution"], source_span: { block_id: "b1", start: 0, end: 3 }, quote: "One",
};
const bullet = (bullet_id: string, text: string, experience: string, experience_title: string | null): ReadyBullet => ({
  bullet_id, text, requirement_ids: ["R1"], attribution: "individual", experience_title, citations: [{ ...CITATION, logical_experience_id: experience }], rounds: 1,
});
const LEFT: TailorResponse["left_out"][number] = { bullet_id: "B9", text: "Cut build time by 45%.", requirement_ids: ["R2"], reason: "inflated", objections: [{ words: "45%", kind: "inflated", note: "No number is given." }] };
const example = (): TailorResponse =>
  TailorResponseSchema.parse({
    status: "tailored", completion: "complete", bullets: [bullet("B1", "One", "a", "Shop")], left_out: [LEFT], uncovered_requirement_ids: ["R2"], stale_reference_count: 0, rounds: [],
    diagnostics: { versions: { writer: "w", critic: "c", checks: "k" }, models: { writer: "m", critic: "m" }, counts: { model_calls: 2, usable_requirements: 2, passages: 1, failed_reviews: 0 }, tokens: { input: 1, output: 1 }, duration_ms: 1 },
  });

describe("resume bullets section", () => {
  it("is offered only when something is Strong or Partial", () => {
    const report = (...fits: string[]) => ({ assessments: fits.map((fit) => ({ fit })) }) as Parameters<typeof canTailor>[0];
    assert.equal(canTailor(report("weak", "partial")), true);
    assert.equal(canTailor(report("strong")), true);
    assert.equal(canTailor(report("weak", "missing")), false);
    assert.equal(canTailor(report()), false);
  });

  it("groups by experience, with one job from two files together and untitled ones apart", () => {
    const groups = groupBullets([bullet("B1", "One", "a", "Shop"), bullet("B2", "Two", "b", "Shop"), bullet("B3", "Three", "a", "Clinic"), bullet("B4", "Four", "c", null), bullet("B5", "Five", "d", null)]);
    assert.deepEqual(groups.map(({ title, bullets }) => [title, bullets.map(({ text }) => text)]), [["Shop", ["One", "Two"]], ["Clinic", ["Three"]], [TAILORING.untitled, ["Four"]], [TAILORING.untitled, ["Five"]]]);
  });

  it("copies the ready bullets as plain text under their titles, and nothing else", () => {
    assert.equal(allBulletsText([bullet("B1", "One", "a", "Shop"), bullet("B2", "Two", "b", "Clinic"), bullet("B3", "Three", "a", "Shop")]), "Shop\n• One\n• Three\n\nClinic\n• Two");
    assert.equal(allBulletsText(example().bullets), "Shop\n• One", "no left-out draft, requirement or citation");
  });

  it("reads a result, and keeps refusals apart from failures worth another try", () => {
    const response = example();
    assert.deepEqual(interpretTailorResponse(200, response), { ok: true, value: response });
    assert.deepEqual(interpretTailorResponse(200, { bullets: [] }).ok, false);
    assert.deepEqual(interpretTailorResponse(502, { error: { message: "Try again.", retryable: true } }), { ok: false, message: "Try again.", retryable: true });
    assert.deepEqual(interpretTailorResponse(429, { error: { message: "Limit reached." } }), { ok: false, message: "Limit reached.", retryable: false });
    assert.deepEqual(interpretTailorResponse(503, null), { ok: false, message: "The server could not answer just now.", retryable: true });
  });

  it("announces a result in one sentence or two", () => {
    const response = example();
    const [ready] = response.bullets;
    assert.equal(tailoringAnnouncement({ ...response, bullets: [ready], left_out: [] }), "1 resume bullet ready.");
    assert.equal(tailoringAnnouncement({ ...response, bullets: [ready, ready], left_out: [LEFT] }), "2 resume bullets ready. 1 left out.");
    assert.equal(tailoringAnnouncement({ ...response, bullets: [], left_out: [LEFT] }), `${TAILORING.noneReady} 1 left out.`);
    assert.equal(tailoringAnnouncement({ ...response, status: "nothing_to_tailor", bullets: [], left_out: [] }), TAILORING.nothing);
  });

  it("says why for every reason, and names requirements in the report's order", () => {
    for (const reason of LEFT_OUT_REASONS) assert.match(LEFT_OUT_TEXT[reason], /^[A-Z].*\.$/);
    const requirements = ["R1", "R2", "R3"].map((requirement_id) => ({ requirement_id }) as JdFitRequirement);
    assert.deepEqual(requirementsById({ requirements }, ["R3", "R9", "R1"]).map(({ requirement_id }) => requirement_id), ["R1", "R3"]);
  });
});
