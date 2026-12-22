import assert from "node:assert/strict";
import { testScope } from "../workspace/testing";
import { describe, it } from "node:test";
import { searchApprovedExperienceEvidenceHybrid, type ApprovedExperienceSearchResult } from "../experience/approvedSearch";
import { buildEvidenceContext, buildExperienceContext, citationFromEvidence, evidenceKey, retainedSourceSpan, selectExperiences } from "./context";
import type { JdFitRequirement } from "./contracts";
import { JdFitError } from "./contracts";
import { JdFitDeadline } from "./generation";
import { retrieveRequirementEvidence, type JdFitSearch } from "./retrieval";
import { makeHit, scriptedSearch } from "./testFixtures";

function requirement(id: number, query = `query ${id}`): JdFitRequirement {
  return { requirement_id: `R${id}`, text: `Requirement ${id}`, importance: "required", retrieval_query: query, category: "technical-skill", key_terms: [], years: null, linked_conditions: false };
}

const vector = () => Array.from({ length: 1536 }, (_, index) => (index === 0 ? 1 : 0));

/**
 * Fake RPC with the same eligibility rule as match_approved_experience_chunks_hybrid: only rows of a non-deleted source's
 * active revision are returned. It records every RPC call so tests can inspect arguments.
 */
function activeRevisionDatabase(
  sources: Array<{ sourceId: string; activeRevisionId: string | null; latestApprovedRevisionId: string }>,
  rows: ApprovedExperienceSearchResult[],
) {
  const calls: Array<{ fn: string; args: Record<string, unknown> }> = [];
  const client = {
    rpc: async (fn: string, args: Record<string, unknown>) => {
      calls.push({ fn, args });
      const active = new Map(sources.map((source) => [source.sourceId, source.activeRevisionId]));
      const data = rows
        .filter((row) => active.get(row.source_id) === row.revision_id)
        .map((row) => ({
          ...row,
          parent_source_document_id: row.parent.source_document_id,
          parent_source_file_name: row.parent.source_file_name,
          parent_source_file_type: row.parent.source_file_type,
          parent_text: row.parent.parent_text,
          parent_metadata: row.parent.metadata,
          parent_created_at: row.parent.created_at,
          parent_updated_at: row.parent.updated_at,
        }));
      return { data, error: null };
    },
  };
  const search: JdFitSearch = (query, options) =>
    searchApprovedExperienceEvidenceHybrid(query, { matchCount: options.matchCount, keyTerms: options.keyTerms, candidateDepth: options.searchDepth, workspace: testScope(client), embed: async () => vector() });
  return { search, calls };
}

describe("JD-fit approved evidence retrieval", () => {
  it("calls only the approved-search helper, never with a source list, at most four at a time", async () => {
    const requirements = Array.from({ length: 10 }, (_, index) => requirement(index + 1));
    const searched = scriptedSearch({});
    await retrieveRequirementEvidence({ requirements, deadline: new JdFitDeadline(10_000), search: searched.search });

    assert.equal(searched.calls.length, 10);
    assert.ok(searched.maxInFlight <= 4, `max in flight was ${searched.maxInFlight}`);
    assert.ok(searched.maxInFlight > 1, "lookups run concurrently");
    for (const call of searched.calls) {
      assert.deepEqual(Object.keys(call.options).sort(), ["keyTerms", "matchCount", "matchThreshold", "searchDepth"]);
      assert.equal(call.options.matchCount, 30);
      assert.equal(call.options.searchDepth, 30);
    }
  });

  it("passes no source filter to the database, so every eligible source is searched", async () => {
    const database = activeRevisionDatabase(
      [{ sourceId: "s1", activeRevisionId: "r1", latestApprovedRevisionId: "r1" }],
      [makeHit({ chunkRowId: "c1", text: "Built APIs.", sourceId: "s1", revisionId: "r1" })],
    );
    const result = await retrieveRequirementEvidence({
      requirements: [requirement(1)],
      deadline: new JdFitDeadline(10_000),
      search: database.search,
    });
    assert.equal(result[0].hits.length, 1);
    assert.deepEqual(database.calls.map((call) => call.fn), ["match_approved_experience_chunks_hybrid"]);
    assert.equal(database.calls[0].args.source_ids, null);
  });

  it("sends each requirement's key terms to hybrid search, and none when it names no exact term", async () => {
    const database = activeRevisionDatabase([{ sourceId: "s1", activeRevisionId: "r1", latestApprovedRevisionId: "r1" }], []);
    await retrieveRequirementEvidence({
      requirements: [
        { ...requirement(1), key_terms: ["Terraform", "AWS"] },
        { ...requirement(2), category: "soft-skill" },
      ],
      deadline: new JdFitDeadline(10_000),
      search: database.search,
      concurrency: 1,
    });
    assert.deepEqual(
      database.calls.map((call) => [call.args.key_terms, call.args.candidate_depth, call.args.match_count]),
      [
        [["Terraform", "AWS"], 30, 30],
        [[], 30, 30],
      ],
    );
  });

  it("uses active R1 while R2 is approved but not indexed, distinguished by revision ID and hash", async () => {
    const shared = { sourceId: "src-1", logicalExperienceId: "exp-atlas", logicalChunkId: "exp-atlas:chunk-1" };
    const r1 = makeHit({ ...shared, chunkRowId: "row-r1", revisionId: "rev-1", approvedContentHash: "sha256:r1", text: "Led the Atlas migration." });
    const r2 = makeHit({ ...shared, chunkRowId: "row-r2", revisionId: "rev-2", approvedContentHash: "sha256:r2", text: "Led the Atlas migration." });
    assert.equal(r1.logical_chunk_id, r2.logical_chunk_id, "both revisions share logical IDs");

    const database = activeRevisionDatabase(
      [{ sourceId: "src-1", activeRevisionId: "rev-1", latestApprovedRevisionId: "rev-2" }],
      [r1, r2],
    );
    const requirements = [requirement(1)];
    const retrieved = await retrieveRequirementEvidence({ requirements, deadline: new JdFitDeadline(10_000), search: database.search });
    const context = buildEvidenceContext(requirements, retrieved);
    const citations = context.evidence.map(citationFromEvidence);

    assert.equal(citations.length, 1);
    assert.equal(citations[0].revision_id, "rev-1");
    assert.equal(citations[0].approved_content_hash, "sha256:r1");
    assert.ok(citations.every((citation) => citation.revision_id !== "rev-2" && citation.approved_content_hash !== "sha256:r2"));
  });

  it("surfaces search failures and deadline expiry as JD-fit errors", async () => {
    const failing: JdFitSearch = async () => {
      throw new Error("Failed to search approved experience evidence: boom");
    };
    await assert.rejects(
      retrieveRequirementEvidence({ requirements: [requirement(1)], deadline: new JdFitDeadline(10_000), search: failing }),
      (error: unknown) => error instanceof JdFitError && error.code === "retrieval-failed" && error.retryable,
    );
    const slow: JdFitSearch = () => new Promise((resolve) => setTimeout(() => resolve([]), 200));
    await assert.rejects(
      retrieveRequirementEvidence({ requirements: [requirement(1)], deadline: new JdFitDeadline(20), search: slow }),
      (error: unknown) => error instanceof JdFitError && error.code === "deadline-exceeded",
    );
  });
});

describe("JD-fit evidence context", () => {
  it("collapses duplicate passages once, including hits without a logical chunk ID", () => {
    const shared = makeHit({ chunkRowId: "c1", text: "Designed REST APIs for billing." });
    const noLogical = makeHit({ chunkRowId: "c2", text: "Ran Kubernetes clusters.", logicalChunkId: null, start: 100 });
    const requirements = [requirement(1), requirement(2)];
    const context = buildEvidenceContext(requirements, [
      { requirement_id: "R1", hits: [shared, noLogical] },
      { requirement_id: "R2", hits: [{ ...shared }, { ...noLogical }] },
    ]);

    assert.equal(context.stats.retrieved_count, 4);
    assert.equal(context.stats.deduped_evidence_count, 2);
    assert.deepEqual(context.evidence.map((record) => record.handle), ["E1", "E2"]);
    assert.deepEqual(context.handlesByRequirement.get("R1"), ["E1", "E2"]);
    assert.deepEqual(context.handlesByRequirement.get("R2"), ["E1", "E2"]);
    assert.equal(evidenceKey(noLogical, retainedSourceSpan(noLogical)!), `${noLogical.source_id}|${noLogical.revision_id}|c2@b1:100-124`);
  });

  it("trims context deterministically, keeping each requirement's best hits first", () => {
    const hit = (id: string, size: number) => makeHit({ chunkRowId: id, text: id.padEnd(size, "."), start: Number(id.slice(1)) * 1000 });
    const requirements = [requirement(1), requirement(2)];
    const retrieved = [
      { requirement_id: "R1", hits: [hit("a1", 40), hit("a2", 40), hit("a3", 40)] },
      { requirement_id: "R2", hits: [hit("b1", 40), hit("b2", 40)] },
    ];
    const first = buildEvidenceContext(requirements, retrieved, 120);
    const second = buildEvidenceContext(requirements, retrieved, 120);

    assert.deepEqual(first.evidence.map((record) => record.hit.id), ["a1", "b1", "a2"]);
    assert.deepEqual(second.evidence.map((record) => record.hit.id), ["a1", "b1", "a2"]);
    assert.equal(first.stats.context_characters, 120);
    assert.equal(first.stats.trimmed_evidence_count, 2);
    assert.equal(first.stats.context_truncated, true);
    assert.deepEqual(first.handlesByRequirement.get("R2"), ["E2"]);
  });

  it("keeps full parent-expanded citation lineage", () => {
    const hit = makeHit({
      chunkRowId: "c9",
      text: "Cut deploy time by 40%.",
      blockId: "b7",
      start: 12,
      evidenceLogicalIds: ["exp-atlas:ev-3", "exp-atlas:ev-4"],
      fileName: "resume.docx",
    });
    const context = buildEvidenceContext([requirement(1)], [{ requirement_id: "R1", hits: [hit] }]);
    const citation = citationFromEvidence(context.evidence[0]);

    assert.deepEqual(citation, {
      evidence_handle: "E1",
      source_id: hit.source_id,
      source_file_name: "resume.docx",
      revision_id: hit.revision_id,
      approved_content_hash: hit.approved_content_hash,
      logical_experience_id: "exp-atlas",
      logical_parent_id: "exp-atlas:parent-1",
      logical_chunk_id: hit.logical_chunk_id,
      evidence_logical_ids: ["exp-atlas:ev-3", "exp-atlas:ev-4"],
      experience_title: null,
      experience_type: "project",
      evidence_kinds: [],
      source_span: { block_id: "b7", start: 12, end: 12 + hit.child_text.length },
      quote: "Cut deploy time by 40%.",
    });
    assert.equal(context.evidence[0].hit.parent.parent_text.includes("Cut deploy time"), true, "parent context is retained");
  });
});

describe("JD-fit experience selection and packing (design D3)", () => {
  const hit = (id: string, experience: string, text = `Passage ${id} of ${experience}.`, block = `b-${id}`) =>
    makeHit({ chunkRowId: id, text, logicalExperienceId: experience, logicalChunkId: `${experience}:${id}`, blockId: block });

  function packed(requirementIds: string[], hitsByRequirement: Record<string, ReturnType<typeof hit>[]>, library: ReturnType<typeof hit>[], budget = 48_000, limit = 3) {
    const requirements = requirementIds.map((id, index) => ({ ...requirement(index + 1), requirement_id: id }));
    const selected = new Map(requirementIds.map((id) => [id, selectExperiences(hitsByRequirement[id] ?? [], limit)]));
    const passagesByExperience = new Map<string, ReturnType<typeof hit>[]>();
    for (const experiences of selected.values()) {
      for (const experience of experiences) {
        passagesByExperience.set(
          experience.key,
          library.filter((passage) => `${passage.source_id}|${passage.revision_id}|${passage.logical_experience_id}` === experience.key),
        );
      }
    }
    return buildExperienceContext({ requirements, selected, passagesByExperience, characterBudget: budget });
  }

  it("selects experiences by best rank, then hit count, and keeps the configured number", () => {
    const hits = [hit("1", "a"), hit("2", "b"), hit("3", "b"), hit("4", "c"), hit("5", "d")];
    assert.deepEqual(selectExperiences(hits, 3).map((experience) => [experience.logical_experience_id, experience.best_rank, experience.hits.length]), [
      ["a", 1, 1],
      ["b", 2, 2],
      ["c", 4, 1],
    ]);
  });

  it("expands an experience whose one passage matched into all of its passages", () => {
    const library = [hit("1", "a"), hit("2", "a"), hit("3", "a")];
    const context = packed(["R1"], { R1: [library[1]] }, library);
    assert.deepEqual(context.evidence.map((record) => record.hit.id), ["1", "2", "3"]);
    assert.deepEqual(context.experiences?.map((group) => [group.label, group.handles, group.partial]), [["X1", ["E1", "E2", "E3"], false]]);
    assert.deepEqual(context.handlesByRequirement.get("R1"), ["E2"], "only the passage search matched, not the expanded ones");
    assert.equal(context.experienceStats?.passages_expanded, 2);
  });

  it("falls back to the requirement's hit passages when the experience does not fit whole", () => {
    const long = "x".repeat(60);
    const library = [hit("1", "a", `Hit ${long}`), hit("2", "a", `Other ${long}`), hit("3", "a", `More ${long}`)];
    const context = packed(["R1"], { R1: [library[0]] }, library, 100);
    assert.deepEqual(context.evidence.map((record) => record.hit.id), ["1"]);
    assert.equal(context.experiences?.[0].partial, true);
    assert.equal(context.experienceStats?.partial_experiences, 1);
    assert.equal(context.stats.context_truncated, true);
  });

  it("drops a stale experience that the read no longer returns and counts it", () => {
    const fresh = hit("1", "a");
    const stale = hit("2", "gone");
    const context = packed(["R1"], { R1: [stale, fresh] }, [fresh]);
    assert.deepEqual(context.evidence.map((record) => record.hit.id), ["1"]);
    assert.equal(context.experienceStats?.stale_experience_count, 1);
    assert.deepEqual(context.handlesByRequirement.get("R1"), ["E1"]);
  });

  it("packs round-robin so each requirement gets its best experience first, with one handle per shared passage", () => {
    const library = [hit("1", "a"), hit("2", "b"), hit("3", "c"), hit("4", "d")];
    const hitsByRequirement = { R1: [library[0], library[1]], R2: [library[2], library[0]], R3: [library[3]] };
    const once = packed(["R1", "R2", "R3"], hitsByRequirement, library);
    const again = packed(["R1", "R2", "R3"], hitsByRequirement, library);
    assert.deepEqual(once.experiences?.map((group) => group.key.split("|")[2]), ["a", "c", "d", "b"]);
    assert.deepEqual(once.handlesByRequirement.get("R2"), ["E2", "E1"]);
    assert.deepEqual(
      once.evidence.map((record) => [record.handle, record.hit.id]),
      again.evidence.map((record) => [record.handle, record.hit.id]),
    );
    assert.equal(new Set(once.evidence.map((record) => record.handle)).size, once.evidence.length);
  });
});
