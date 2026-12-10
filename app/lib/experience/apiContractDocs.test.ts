import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

function readExperienceReadme() {
  return readFileSync(join(process.cwd(), "app/lib/experience/README.md"), "utf8");
}

describe("experience API contract documentation", () => {
  it("documents experience endpoints and recoverable errors", () => {
    const readme = readExperienceReadme();
    for (const route of [
      "POST /api/experiences",
      "GET /api/experiences",
      "GET /api/experiences/[id]",
      "POST /api/experiences/[id]/extract",
      "POST /api/experiences/[id]/parse",
      "PATCH /api/experiences/[id]/draft",
      "POST /api/experiences/[id]/approve",
      "POST /api/experiences/[id]/draft-from-approved",
      "POST /api/experiences/[id]/version",
      "GET /api/experiences/[id]/revisions/[revisionId]/export",
      "GET /api/experiences/[id]/file",
      "DELETE /api/experiences/[id]",
    ]) {
      assert.match(readme, new RegExp(route.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    }

    for (const errorCode of [
      "draft-validation-failed",
      "draft-version-conflict",
      "approval-version-conflict",
      "approval-candidate-stale",
      "revision-export-unavailable",
      "source-file-unavailable",
      "cleanup-pending",
      "source-storage-delete-failed",
      "cross-origin-rejected",
      "same-file",
      "duplicate-source",
      "source-busy",
      "source-changed",
    ]) {
      assert.match(readme, new RegExp(errorCode));
    }

    assert.match(readme, /Approved Search, Export, And Deletion Contracts/);
    assert.match(readme, /Superseded accepted revisions remain exportable before source deletion/);
    assert.match(readme, /approved search, detail, file serving, retained export, parsing, approval, and indexing still treat it as ineligible/);
    assert.match(readme, /20261029082531_delete_experience_source\.sql/);
  });

  it("documents the read-only approved version number fields", () => {
    const readme = readExperienceReadme();
    for (const field of ["active_version_number", "latest_approved_version_number", "approved_versions", "numberApprovedVersions"]) {
      assert.match(readme, new RegExp(field));
    }
    assert.match(readme, /A version number is never accepted as an identifier/);
  });
});
