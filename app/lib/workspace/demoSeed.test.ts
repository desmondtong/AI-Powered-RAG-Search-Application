import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { assignRevisionLogicalIds, parseCanonicalExperienceRevision, parseExtractionSnapshot } from "../experience/contracts";
import { documentedCanonicalProjectFixture, documentedExtractionSnapshotFixture } from "../experience/fixtures";
import { OWNER_WORKSPACE_ID } from "./constants";
import { seedDemoWorkspace, templateDraftGenerator, type DemoTemplate } from "./demoSeed";

const approved = assignRevisionLogicalIds(parseCanonicalExperienceRevision(documentedCanonicalProjectFixture));
const template: DemoTemplate = {
  source_id: approved.source.source_id,
  original_byte_sha256: "0".repeat(64),
  extraction_id: approved.extraction.extraction_snapshot_id,
  revision_id: approved.revision.revision_id,
  approved_json: { ...approved, revision: { ...approved.revision, status: "approved", approved_content_hash: "hash" } },
};

describe("demo seeding", () => {
  it("replays the template's approved content as a draft under the visitor's own identities", async () => {
    const snapshot = parseExtractionSnapshot({
      ...documentedExtractionSnapshotFixture,
      source_id: "d0000000-0000-4000-8000-00000000000d",
      extraction_snapshot_id: "e0000000-0000-4000-8000-00000000000e",
      text_sha256: approved.extraction.text_sha256,
    });
    const result = await templateDraftGenerator(template)({ snapshot, revisionId: "f0000000-0000-4000-8000-00000000000f" });
    assert.equal(result.draft.source.source_id, snapshot.source_id);
    assert.equal(result.draft.extraction.extraction_snapshot_id, snapshot.extraction_snapshot_id);
    assert.deepEqual(
      [result.draft.revision.revision_id, result.draft.revision.status, result.draft.revision.draft_version, result.draft.revision.approved_content_hash],
      ["f0000000-0000-4000-8000-00000000000f", "draft", 1, null],
    );
    assert.deepEqual(result.draft.experiences, approved.experiences, "the evidence is the template's, unchanged");
    assert.equal(result.repairAttempted, false);
  });

  it("refuses a seed file whose text no longer matches the template", async () => {
    const snapshot = parseExtractionSnapshot({ ...documentedExtractionSnapshotFixture, text_sha256: "f".repeat(64) });
    await assert.rejects(templateDraftGenerator(template)({ snapshot, revisionId: "r" }), /rebuild the template/);
  });

  it("seeds only demo workspaces, and only from the template's exact bytes, before touching any source", async () => {
    const untouched = new Proxy({}, { get: () => () => assert.fail("no database call expected") }) as unknown as SupabaseClient;
    await assert.rejects(seedDemoWorkspace({ mode: "owner", workspaceId: OWNER_WORKSPACE_ID, client: untouched }), /Only demo workspaces/);
    await assert.rejects(
      seedDemoWorkspace(
        { mode: "demo", workspaceId: "a0000000-0000-4000-8000-00000000000a", client: untouched },
        { readTemplate: async () => template, loadSeedFile: async () => new Uint8Array([1, 2, 3]) },
      ),
      /differs from the template's source/,
    );
  });
});
