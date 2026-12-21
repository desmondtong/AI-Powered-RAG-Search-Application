import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

// Compiled to .experience-test-build/app/lib/workspace, so the repository root is four levels up.
const ROOT = path.resolve(__dirname, "../../../..");
const MIGRATION = readFileSync(path.join(ROOT, "supabase/migrations/20261221090000_demo_analytics.sql"), "utf8");

describe("demo analytics migration", () => {
  it("counts the offered sample upload by the hash of public/demo/upload-sample.docx", () => {
    const fileHash = createHash("sha256").update(readFileSync(path.join(ROOT, "public/demo/upload-sample.docx"))).digest("hex");
    const declared = /FUNCTION private\.demo_upload_sample_sha256\(\)[\s\S]*?SELECT '([0-9a-f]{64})'::text/.exec(MIGRATION)?.[1];
    assert.equal(declared, fileHash, "regenerated the sample? update private.demo_upload_sample_sha256() in a new migration");
  });

  it("stores no IP address or user-agent column", () => {
    const table = /CREATE TABLE private\.demo_visits \(([\s\S]*?)\n\);/.exec(MIGRATION)?.[1] ?? "";
    assert.ok(table.length > 0);
    assert.doesNotMatch(table, /\b(ip|ip_address|address|user_agent|referrer|referer)\b/i);
  });
});
