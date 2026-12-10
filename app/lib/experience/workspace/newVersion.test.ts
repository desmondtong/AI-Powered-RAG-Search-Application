import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readNewVersionResponse } from "./newVersion";

describe("readNewVersionResponse (F2)", () => {
  it("accepts a successful swap", () => {
    assert.deepEqual(readNewVersionResponse(true, { source: { id: "s" } }), { ok: true });
  });
  it("says the file is already current", () => {
    const result = readNewVersionResponse(false, { error: { code: "same-file", message: "x" } });
    assert.equal(result.ok, false);
    assert.equal(!result.ok && result.message, "This is already the current file.");
  });
  it("names and links the other source for a duplicate", () => {
    const result = readNewVersionResponse(false, { error: { code: "duplicate-source", message: "x", details: { source_id: "s2", file_name: "CV 2025.pdf" } } });
    assert.deepEqual(result, { ok: false, message: "This file is already uploaded as CV 2025.pdf.", duplicate: { id: "s2", name: "CV 2025.pdf" } });
  });
  it("falls back to the API message", () => {
    const result = readNewVersionResponse(false, { error: { code: "source-busy", message: "This file is being processed." } });
    assert.equal(!result.ok && result.message, "This file is being processed.");
  });
});
