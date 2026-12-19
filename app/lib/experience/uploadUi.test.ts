import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  autostartKey,
  getDocumentsUploadConfig,
  getDocumentsUploadErrorMessage,
  isDocumentsUploadSuccess,
  oversizedUploadMessage,
  pickedFiles,
  shouldAutostart,
  uploadedSourceId,
} from "./uploadUi";
import { EXPERIENCE_EXTRACTION_LIMITS } from "./extractionValidation";
import { DEMO } from "./workspace/copy";
import { DEMO_MAX_UPLOAD_BYTES } from "../workspace/demoQuota";

describe("experience upload UI contracts", () => {
  it("scopes the inline upload to the experience API, DOCX and PDF, with the new labels", () => {
    const experience = getDocumentsUploadConfig("experience");

    assert.equal(experience.endpoint, "/api/experiences");
    assert.equal(experience.accept, ".pdf,.docx");
    assert.equal(experience.title, "Upload experience file");
    assert.equal(experience.body, "Drop DOCX or selectable-text PDF files here, or browse. Max 10 MB each.");
    assert.equal("hint" in experience, false);
    assert.deepEqual(getDocumentsUploadConfig(), experience);
  });

  it("states the demo's lower upload limit wherever the drop zone states a size", () => {
    const megabytes = DEMO_MAX_UPLOAD_BYTES / (1024 * 1024);
    assert.match(DEMO.body, new RegExp(`Max ${megabytes} MB each\\.$`));
    assert.match(DEMO.bodyTouch, new RegExp(`max ${megabytes} MB each\\.$`));
  });

  it("checks size in the browser against the same limit the server enforces", () => {
    const experience = getDocumentsUploadConfig("experience");
    const limit = EXPERIENCE_EXTRACTION_LIMITS.maxUploadBytes;

    assert.equal(experience.maxBytes, limit, "client and server limits must not drift");
    assert.equal(limit, 10 * 1024 * 1024);
    assert.match(experience.tooLargeMessage, /10 MB/, "the message names the limit");
    assert.match(experience.tooLargeMessage, /smaller or split/);
    assert.equal(oversizedUploadMessage({ size: limit }), null, "exactly at the limit is accepted, as on the server");
    assert.equal(oversizedUploadMessage({ size: limit + 1 }), experience.tooLargeMessage);
    assert.equal(oversizedUploadMessage({ size: 0 }), null, "empty files are left to the server's empty-file error");
  });

  it("keeps every picked or dropped file, in order", () => {
    const files = [{ name: "a.docx" }, { name: "b.pdf" }] as unknown as File[];
    const list = { length: files.length, item: (index: number) => files[index] ?? null };
    assert.deepEqual(pickedFiles(list).map((file) => file.name), ["a.docx", "b.pdf"]);
    assert.deepEqual(pickedFiles(null), []);
  });

  it("interprets experience upload responses", () => {
    assert.equal(isDocumentsUploadSuccess("experience", { source: { id: "source-1", file_name: "work.docx" } }), true);
    assert.equal(isDocumentsUploadSuccess("experience", { success: true, fileName: "notes.pdf", chunks: 3 }), false);
    assert.equal(isDocumentsUploadSuccess("experience", { source: { id: "source-1" }, error: "failed" }), false);
    assert.equal(isDocumentsUploadSuccess("experience", null), false);
    assert.equal(uploadedSourceId({ source: { id: "source-1" } }), "source-1");
    assert.equal(uploadedSourceId({ source: {} }), null);
  });

  it("auto-starts processing only for a new upload that is still uploaded", () => {
    assert.equal(shouldAutostart({ source: { id: "s1", status: "uploaded" }, upload_state: "uploaded", next_action: "extract" }), true);
    assert.equal(shouldAutostart({ source: { id: "s1", status: "uploaded" }, upload_state: "already-uploaded" }), false);
    assert.equal(shouldAutostart({ source: { id: "s1", status: "draft" }, upload_state: "already-uploaded" }), false);
    assert.equal(shouldAutostart({ source: { id: "s1", status: "extracted" }, upload_state: "uploaded" }), false);
    assert.equal(shouldAutostart({ source: { status: "uploaded" }, upload_state: "uploaded" }), false);
    assert.equal(shouldAutostart(null), false);
    assert.equal(autostartKey("s1"), "jdfit:autostart:s1");
  });

  it("reads upload error messages and falls back when none is given", () => {
    assert.equal(getDocumentsUploadErrorMessage({ error: { message: "Experience source file is required." } }), "Experience source file is required.");
    assert.equal(getDocumentsUploadErrorMessage({ error: { code: "file-too-large", message: "File exceeds 10 MB." } }), "File exceeds 10 MB.");
    assert.equal(getDocumentsUploadErrorMessage({ error: "Bad request" }), "Bad request");
    assert.equal(getDocumentsUploadErrorMessage(null), "Upload failed. Try again.");
  });
});
