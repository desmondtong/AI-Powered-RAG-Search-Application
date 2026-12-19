import assert from "node:assert/strict";
import { TEST_WORKSPACE_ID, testWorkspace } from "../workspace/testing";
import { describe, it } from "node:test";
import { ExperienceApiError } from "./apiRoutes";
import { uploadExperienceSourceVersion } from "./apiService";
import { hashExperienceSourceBytes } from "./sourceStorage";

type Row = Record<string, unknown>;
type Filter = { key: string; value: unknown };

/** A tiny in-memory `experience_sources` table with select/update filters and a private bucket. */
class FakeClient {
  readonly uploads: string[] = [];
  readonly removals: string[] = [];
  readonly updates: Row[] = [];
  /** Run just before an update applies, to simulate a concurrent change. */
  beforeUpdate: (() => void) | null = null;

  constructor(readonly rows: Row[]) {}

  from(table: string) {
    assert.equal(table, "experience_sources");
    const rows = this.rows;
    const updates = this.updates;
    const beforeUpdate = () => this.beforeUpdate?.();
    const filters: Filter[] = [];
    let patch: Row | null = null;
    let max: number | null = null;
    const builder = {
      select() {
        return builder;
      },
      update(values: Row) {
        patch = values;
        return builder;
      },
      eq(key: string, value: unknown) {
        if (key === "workspace_id" && value === TEST_WORKSPACE_ID) return builder;
        filters.push({ key, value });
        return builder;
      },
      is(key: string, value: unknown) {
        filters.push({ key, value });
        return builder;
      },
      limit(value: number) {
        max = value;
        return builder;
      },
      then(resolve: (value: { data: Row[]; error: null }) => void) {
        if (patch) beforeUpdate();
        let matched = rows.filter((row) => filters.every((filter) => (row[filter.key] ?? null) === filter.value));
        if (patch) {
          updates.push(patch);
          for (const row of matched) Object.assign(row, patch);
          matched = matched.map((row) => ({ id: row.id }));
        }
        if (max !== null) matched = matched.slice(0, max);
        return Promise.resolve({ data: matched, error: null }).then(resolve);
      },
    };
    return builder;
  }

  storage = {
    from: (bucket: string) => {
      assert.equal(bucket, "experience-sources");
      return {
        upload: async (path: string) => {
          this.uploads.push(path);
          return { data: { path }, error: null };
        },
        remove: async (paths: string[]) => {
          this.removals.push(...paths);
          return { data: paths, error: null };
        },
      };
    },
  };
}

const pdf = (text: string) => `%PDF-1.4\n1 0 obj\n<< /Title (${text}) >>\nendobj\n%%EOF`;
const OLD_BYTES = Buffer.from(pdf("old cv text"));
const OLD_HASH = hashExperienceSourceBytes(OLD_BYTES);
const OLD_PATH = `${TEST_WORKSPACE_ID}/sources/sha256/${OLD_HASH.slice(0, 2)}/${OLD_HASH}/original.pdf`;

function indexedSource(overrides: Row = {}): Row {
  return {
    id: "source-1",
    original_byte_sha256: OLD_HASH,
    original_file_name: "cv.pdf",
    original_file_type: "application/pdf",
    original_file_size: OLD_BYTES.byteLength,
    storage_bucket: "experience-sources",
    storage_path: OLD_PATH,
    status: "indexed",
    latest_extraction_id: "x1",
    latest_draft_revision_id: null,
    latest_approved_revision_id: "r1",
    active_revision_id: "r1",
    execution_token: null,
    execution_token_expires_at: null,
    failure: null,
    cleanup_error: null,
    deleted_at: null,
    created_at: "2026-12-01T00:00:00.000Z",
    updated_at: "2026-12-01T00:00:00.000Z",
    ...overrides,
  };
}

const file = (text: string, name = "cv-2026.pdf") => new File([pdf(text)], name, { type: "application/pdf" });
const NEW_TEXT = "new cv text with Kubernetes and more experience";

async function rejectsWith(promise: Promise<unknown>, code: string) {
  await assert.rejects(promise, (error: unknown) => error instanceof ExperienceApiError && error.code === code && error.status === 409);
}

describe("upload a new version of a source file (F2)", () => {
  it("swaps the file under the same source and keeps the searchable revision", async () => {
    const client = new FakeClient([indexedSource()]);
    const result = await uploadExperienceSourceVersion("source-1", file(NEW_TEXT), testWorkspace(client));
    const row = client.rows[0];
    const newHash = hashExperienceSourceBytes(Buffer.from(pdf(NEW_TEXT)));
    assert.equal(result.source.id, "source-1");
    assert.equal(result.next_action, "extract");
    assert.equal(row.status, "uploaded");
    assert.equal(row.original_byte_sha256, newHash);
    assert.equal(row.original_file_name, "cv-2026.pdf");
    assert.equal(row.latest_extraction_id, null);
    assert.equal(row.latest_draft_revision_id, null);
    assert.equal(row.active_revision_id, "r1", "the indexed version stays searchable");
    assert.equal(row.latest_approved_revision_id, "r1");
    assert.equal(client.rows.length, 1, "no second source");
    assert.deepEqual(client.uploads, [`${TEST_WORKSPACE_ID}/sources/sha256/${newHash.slice(0, 2)}/${newHash}/original.pdf`]);
    assert.deepEqual(client.removals, [OLD_PATH], "the replaced file is removed");
  });

  it("rejects the same bytes without changing anything", async () => {
    const client = new FakeClient([indexedSource()]);
    await rejectsWith(uploadExperienceSourceVersion("source-1", file("old cv text"), testWorkspace(client)), "same-file");
    assert.equal(client.updates.length, 0);
    assert.equal(client.uploads.length, 0);
  });

  it("rejects bytes that belong to another source and names it", async () => {
    const otherHash = hashExperienceSourceBytes(Buffer.from(pdf(NEW_TEXT)));
    const client = new FakeClient([indexedSource(), indexedSource({ id: "source-2", original_byte_sha256: otherHash, original_file_name: "other.txt" })]);
    await assert.rejects(
      uploadExperienceSourceVersion("source-1", file(NEW_TEXT), testWorkspace(client)),
      (error: unknown) => error instanceof ExperienceApiError && error.code === "duplicate-source" && error.details.source_id === "source-2",
    );
    assert.equal(client.updates.length, 0);
  });

  for (const status of ["extracting", "parsing", "indexing", "cleanup-pending"]) {
    it(`rejects while the source is ${status}`, async () => {
      const client = new FakeClient([indexedSource({ status })]);
      await rejectsWith(uploadExperienceSourceVersion("source-1", file(NEW_TEXT), testWorkspace(client)), "source-busy");
      assert.equal(client.uploads.length, 0);
    });
  }

  it("rejects while an execution lease is live", async () => {
    const client = new FakeClient([indexedSource({ execution_token: "t", execution_token_expires_at: new Date(Date.now() + 60_000).toISOString() })]);
    await rejectsWith(uploadExperienceSourceVersion("source-1", file(NEW_TEXT), testWorkspace(client)), "source-busy");
  });

  it("misses the swap when the row changed meanwhile and removes the new object", async () => {
    const client = new FakeClient([indexedSource()]);
    client.beforeUpdate = () => {
      client.rows[0].status = "extracting";
    };
    await rejectsWith(uploadExperienceSourceVersion("source-1", file(NEW_TEXT), testWorkspace(client)), "source-changed");
    assert.equal(client.rows[0].original_byte_sha256, OLD_HASH);
    assert.deepEqual(client.removals, client.uploads, "the newly stored object is removed");
  });
});
