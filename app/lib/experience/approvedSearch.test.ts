import assert from "node:assert/strict";
import { TEST_WORKSPACE_ID, testScope } from "../workspace/testing";
import { describe, it } from "node:test";
import {
  searchApprovedExperienceEvidence,
  readApprovedExperiencePassages,
  readActiveApprovedContent,
  searchApprovedExperienceEvidenceHybrid,
  type ActiveApprovedContentClient,
  type ActiveApprovedContentQuery,
  type ApprovedExperienceSearchClient,
} from "./approvedSearch";

class MockApprovedSearchClient implements ApprovedExperienceSearchClient {
  readonly calls: Array<{ functionName: string; args: Record<string, unknown> }> = [];
  error: { code?: string; message?: string } | null = null;

  async rpc(functionName: string, args: Record<string, unknown>) {
    this.calls.push({ functionName, args });
    if (this.error) {
      return { data: null, error: this.error };
    }
    return {
      data: [
        {
          id: "chunk-1",
          parent_id: "parent-1",
          child_text: "Exact citation",
          embedding_text: "Project: Exact citation",
          metadata: {
            logical_chunk_id: "logical-chunk-1",
            source_spans: [{ block_id: "block-1", start: 0, end: 14 }],
          },
          chunk_index: 0,
          similarity: 0.91,
          source_id: "source-1",
          revision_id: "revision-1",
          approved_content_hash: "approved-hash",
          logical_experience_id: "experience-1",
          logical_parent_id: "parent-logical-1",
          logical_chunk_id: "logical-chunk-1",
          parent_source_document_id: "source-1",
          parent_source_file_name: "experience.docx",
          parent_source_file_type: "docx",
          parent_text: "Project parent context",
          parent_metadata: {
            logical_parent_id: "parent-logical-1",
          },
          parent_created_at: "2026-10-29T00:00:00.000Z",
          parent_updated_at: "2026-10-29T00:00:00.000Z",
        },
      ],
      error: null,
    };
  }
}

function vector(fill = 0.5) {
  return Array.from({ length: 1536 }, () => fill);
}

describe("approved experience search", () => {
  it("searches active approved experience evidence and returns parent-expanded lineage", async () => {
    const client = new MockApprovedSearchClient();
    const results = await searchApprovedExperienceEvidence("API integration", {
      workspace: testScope(client),
      embed: async (input, taskType) => {
        assert.equal(input, "API integration");
        assert.equal(taskType, "RETRIEVAL_QUERY");
        return vector();
      },
    });

    assert.equal(client.calls.length, 1);
    assert.equal(client.calls[0].functionName, "match_approved_experience_chunks");
    assert.equal(client.calls[0].args.source_ids, null);
    assert.equal(client.calls[0].args.match_count, 10);
    assert.equal(results[0].source_id, "source-1");
    assert.equal(results[0].revision_id, "revision-1");
    assert.equal(results[0].logical_experience_id, "experience-1");
    assert.equal(results[0].logical_parent_id, "parent-logical-1");
    assert.equal(results[0].logical_chunk_id, "logical-chunk-1");
    assert.equal(results[0].parent.parent_text, "Project parent context");
    assert.equal(results[0].parent.source_document_id, "source-1");
  });

  it("validates selected sources before retrieval and preserves selected-source filtering", async () => {
    const client = new MockApprovedSearchClient();
    await searchApprovedExperienceEvidence("query", {
      workspace: testScope(client),
      sourceIds: ["source-1", "source-1", "source-2"],
      matchCount: 3,
      matchThreshold: 0.2,
      embed: async () => vector(),
    });

    assert.deepEqual(client.calls[0].args.source_ids, ["source-1", "source-2"]);
    assert.equal(client.calls[0].args.match_count, 3);
    assert.equal(client.calls[0].args.match_threshold, 0.2);

    await assert.rejects(
      () =>
        searchApprovedExperienceEvidence("query", {
          workspace: testScope(client),
          sourceIds: ["source-1", " "],
          embed: async () => vector(),
        }),
      /sourceIds must contain only non-empty source IDs/,
    );
  });

  it("treats an explicit empty source selection as no matches without embedding", async () => {
    const client = new MockApprovedSearchClient();
    let embedded = false;
    const results = await searchApprovedExperienceEvidence("query", {
      workspace: testScope(client),
      sourceIds: [],
      embed: async () => {
        embedded = true;
        return vector();
      },
    });

    assert.deepEqual(results, []);
    assert.equal(embedded, false);
    assert.equal(client.calls.length, 0);
  });

  it("surfaces ineligible selected-source errors without widening search", async () => {
    const client = new MockApprovedSearchClient();
    client.error = { code: "40001", message: "Selected experience source is not eligible for approved search" };

    await assert.rejects(
      () =>
        searchApprovedExperienceEvidence("query", {
          workspace: testScope(client),
          sourceIds: ["missing-source"],
          embed: async () => vector(),
        }),
      /not eligible/,
    );
    assert.deepEqual(client.calls[0].args.source_ids, ["missing-source"]);
  });

  it("rejects invalid query options and embeddings before calling the RPC", async () => {
    const client = new MockApprovedSearchClient();
    await assert.rejects(
      () => searchApprovedExperienceEvidence("", { workspace: testScope(client), embed: async () => vector() }),
      /query must be non-empty text/,
    );
    await assert.rejects(
      () => searchApprovedExperienceEvidence("query", { workspace: testScope(client), matchCount: 0, embed: async () => vector() }),
      /matchCount must be between 1 and 100/,
    );
    await assert.rejects(
      () => searchApprovedExperienceEvidence("query", { workspace: testScope(client), matchThreshold: 2, embed: async () => vector() }),
      /matchThreshold must be between -1 and 1/,
    );
    await assert.rejects(
      () => searchApprovedExperienceEvidence("query", { workspace: testScope(client), embed: async () => [1, 2, 3] }),
      /finite 1536-dimensional vector/,
    );
    assert.equal(client.calls.length, 0);
  });
});

describe("hybrid approved experience search", () => {
  class RankedClient implements ApprovedExperienceSearchClient {
    readonly inner = new MockApprovedSearchClient();
    ranks: Record<string, unknown> = { vector_rank: 12, keyword_rank: 1, fused_score: 1 / 72 + 1 / 61 };
    get calls() {
      return this.inner.calls;
    }
    async rpc(functionName: string, args: Record<string, unknown>) {
      const result = await this.inner.rpc(functionName, args);
      return { data: (result.data ?? []).map((row) => ({ ...row, ...this.ranks })), error: result.error };
    }
  }

  it("calls the hybrid RPC with phrase terms, depth and count, and returns both ranks with the fused score", async () => {
    const client = new RankedClient();
    const results = await searchApprovedExperienceEvidenceHybrid("operate Terraform", {
      workspace: testScope(client),
      embed: async () => vector(),
      keyTerms: ["  Terraform ", "terraform", "AWS   VPC"],
      matchCount: 8,
      candidateDepth: 30,
    });
    assert.equal(client.calls[0].functionName, "match_approved_experience_chunks_hybrid");
    assert.deepEqual(client.calls[0].args.key_terms, ["Terraform", "AWS VPC"]);
    assert.equal(client.calls[0].args.candidate_depth, 30);
    assert.equal(client.calls[0].args.match_count, 8);
    assert.equal(client.calls[0].args.source_ids, null);
    assert.equal(results[0].vector_rank, 12);
    assert.equal(results[0].keyword_rank, 1);
    assert.ok(Math.abs(results[0].fused_score - (1 / 72 + 1 / 61)) < 1e-12);
    assert.equal(results[0].logical_experience_id, "experience-1");
  });

  it("sends no terms when there are none, so ranking is vector only, and maps a missing keyword rank to null", async () => {
    const client = new RankedClient();
    client.ranks = { vector_rank: 1, keyword_rank: null, fused_score: 1 / 61 };
    const results = await searchApprovedExperienceEvidenceHybrid("communication", { workspace: testScope(client), embed: async () => vector() });
    assert.deepEqual(client.calls[0].args.key_terms, []);
    assert.equal(client.calls[0].args.candidate_depth, 30);
    assert.equal(results[0].keyword_rank, null);
  });

  it("rejects too many terms and returns nothing for an empty source selection without embedding", async () => {
    const client = new RankedClient();
    await assert.rejects(
      searchApprovedExperienceEvidenceHybrid("x", { workspace: testScope(client), embed: async () => vector(), keyTerms: Array.from({ length: 11 }, (_, index) => `t${index}`) }),
      /at most 10 terms/,
    );
    let embedded = false;
    const empty = await searchApprovedExperienceEvidenceHybrid("x", { workspace: testScope(client), sourceIds: [], embed: async () => ((embedded = true), vector()) });
    assert.deepEqual(empty, []);
    assert.equal(embedded, false);
    assert.equal(client.calls.length, 0);
  });
});

describe("approved experience passage read", () => {
  it("reads the named experiences in one call and keeps the returned order and lineage", async () => {
    const client = new MockApprovedSearchClient();
    const passages = await readApprovedExperiencePassages(
      [
        { revision_id: "revision-1", logical_experience_id: "experience-1" },
        { revision_id: "revision-2", logical_experience_id: "experience-9" },
      ],
      { workspace: testScope(client) },
    );
    assert.equal(client.calls.length, 1);
    assert.equal(client.calls[0].functionName, "read_approved_experience_passages");
    assert.deepEqual(client.calls[0].args, {
      p_workspace_id: TEST_WORKSPACE_ID,
      revision_ids: ["revision-1", "revision-2"],
      logical_experience_ids: ["experience-1", "experience-9"],
    });
    assert.deepEqual(
      passages.map((passage) => [passage.id, passage.logical_experience_id, passage.logical_chunk_id, passage.parent.parent_text]),
      [["chunk-1", "experience-1", "logical-chunk-1", "Project parent context"]],
    );
  });

  it("returns nothing for a stale experience and makes no call for an empty list", async () => {
    const stale: ApprovedExperienceSearchClient = { rpc: async () => ({ data: [], error: null }) };
    assert.deepEqual(await readApprovedExperiencePassages([{ revision_id: "old-revision", logical_experience_id: "experience-1" }], { workspace: testScope(stale) }), []);
    const client = new MockApprovedSearchClient();
    assert.deepEqual(await readApprovedExperiencePassages([], { workspace: testScope(client) }), []);
    assert.equal(client.calls.length, 0);
  });

  it("surfaces read errors", async () => {
    const client = new MockApprovedSearchClient();
    client.error = { message: "permission denied" };
    await assert.rejects(readApprovedExperiencePassages([{ revision_id: "r", logical_experience_id: "e" }], { workspace: testScope(client) }), /permission denied/);
  });
});

describe("active approved content read", () => {
  type Row = Record<string, unknown>;
  function tableClient(tables: Record<string, Row[]>) {
    const calls: string[] = [];
    const client: ActiveApprovedContentClient = {
      from(table) {
        return {
          select(columns) {
            calls.push(`${table}:${columns}`);
            const filters: Array<(row: Row) => boolean> = [];
            const query: ActiveApprovedContentQuery = {
              is(column, value) {
                filters.push((row) => (row[column] ?? null) === value);
                return query;
              },
              in(column, values) {
                filters.push((row) => values.includes(row[column] as string));
                return query;
              },
              eq(column, value) {
                if (column === "workspace_id" && value === TEST_WORKSPACE_ID) return query;
                filters.push((row) => row[column] === value);
                return query;
              },
              then(resolve, reject) {
                const data = (tables[table] ?? []).filter((row) => filters.every((filter) => filter(row)));
                return Promise.resolve({ data, error: null }).then(resolve, reject);
              },
            };
            return query;
          },
        };
      },
    };
    return { client, calls };
  }

  const approved = { schema_version: "x" };
  const tables = {
    experience_sources: [
      { id: "s1", active_revision_id: "r1", deleted_at: null },
      { id: "s2", active_revision_id: "r2", deleted_at: "2026-11-01T00:00:00Z" },
      { id: "s3", active_revision_id: "r3", deleted_at: null },
      { id: "s4", active_revision_id: null, deleted_at: null },
      { id: "s5", active_revision_id: "r5", deleted_at: null },
    ],
    experience_revisions: [
      { id: "r1", source_id: "s1", status: "indexed", approved_content_hash: "h1", approved_json: approved },
      { id: "r1-old", source_id: "s1", status: "indexed", approved_content_hash: "h0", approved_json: approved },
      { id: "r2", source_id: "s2", status: "indexed", approved_content_hash: "h2", approved_json: approved },
      { id: "r3", source_id: "s3", status: "publishing", approved_content_hash: "h3", approved_json: approved },
      { id: "r5", source_id: "s5", status: "indexed", approved_content_hash: "h5", approved_json: approved },
    ],
  };

  it("returns only the active indexed revision of each nondeleted source", async () => {
    const { client, calls } = tableClient(tables);
    const rows = await readActiveApprovedContent({ workspace: testScope(client) });
    assert.deepEqual(rows.map((row) => [row.source_id, row.revision_id, row.approved_content_hash]), [
      ["s1", "r1", "h1"],
      ["s5", "r5", "h5"],
    ]);
    assert.deepEqual(calls, ["experience_sources:id, active_revision_id", "experience_revisions:id, source_id, approved_content_hash, approved_json"]);
  });

  it("limits the read to the given sources and reads nothing for an empty selection", async () => {
    const { client, calls } = tableClient(tables);
    assert.deepEqual((await readActiveApprovedContent({ workspace: testScope(client), sourceIds: ["s5"] })).map((row) => row.source_id), ["s5"]);
    assert.deepEqual(await readActiveApprovedContent({ workspace: testScope(client), sourceIds: [] }), []);
    assert.equal(calls.length, 2);
  });
});
