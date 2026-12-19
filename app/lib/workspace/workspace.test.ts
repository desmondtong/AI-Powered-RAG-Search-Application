import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, it } from "node:test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { OWNER_WORKSPACE_ID, WORKSPACE_ID_HEADER, isPublicDemo, isUuid } from "./constants";
import { WorkspaceUnavailableError, resolveWorkspaceContext, serviceWorkspace } from "./context";
import { findUnscopedCalls } from "./scopeCheck";

const OWNER_CLIENT = { owner: true } as unknown as SupabaseClient;
const DEMO_CLIENT = { demo: true } as unknown as SupabaseClient;
const VISITOR_WORKSPACE = "a0000000-0000-4000-8000-00000000000a";
const FORGED_WORKSPACE = "b0000000-0000-4000-8000-00000000000b";

function request(url: string, headers: Record<string, string> = {}, body?: unknown) {
  return new Request(url, {
    method: body === undefined ? "GET" : "POST",
    headers: { "content-type": "application/json", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

describe("request workspace resolution", () => {
  it("is always the owner workspace on the owner service, whatever the request names", () => {
    const forged = request(
      `https://jd-fit.example/api/experiences?workspace_id=${FORGED_WORKSPACE}&workspaceId=${FORGED_WORKSPACE}`,
      { [WORKSPACE_ID_HEADER]: FORGED_WORKSPACE, "x-workspace-id": FORGED_WORKSPACE },
      { workspaceId: FORGED_WORKSPACE, workspace_id: FORGED_WORKSPACE },
    );
    for (const env of [{}, { PUBLIC_DEMO: "false" }, { PUBLIC_DEMO: "1" }, { PUBLIC_DEMO: "TRUE" }]) {
      const workspace = resolveWorkspaceContext(forged, { env, ownerClient: OWNER_CLIENT });
      assert.deepEqual(workspace, { mode: "owner", workspaceId: OWNER_WORKSPACE_ID, client: OWNER_CLIENT });
    }
  });

  it("uses only the proxy header on the demo service and ignores workspaces named in the query or body", () => {
    const visitor = request(
      `https://demo.example/api/experiences?workspace_id=${FORGED_WORKSPACE}`,
      { [WORKSPACE_ID_HEADER]: VISITOR_WORKSPACE, "x-workspace-id": FORGED_WORKSPACE },
      { workspaceId: FORGED_WORKSPACE },
    );
    const seen: Request[] = [];
    const workspace = resolveWorkspaceContext(visitor, {
      env: { PUBLIC_DEMO: "true" },
      demoClient: (req) => (seen.push(req), DEMO_CLIENT),
    });
    assert.deepEqual(workspace, { mode: "demo", workspaceId: VISITOR_WORKSPACE, client: DEMO_CLIENT });
    assert.equal(seen.length, 1, "the visitor-session client is built from the request's own cookies");
  });

  it("fails closed on the demo service without a valid proxy header, before any client is built", () => {
    for (const headers of [{} as Record<string, string>, { [WORKSPACE_ID_HEADER]: "" }, { [WORKSPACE_ID_HEADER]: "not-a-uuid" }, { [WORKSPACE_ID_HEADER]: `${VISITOR_WORKSPACE},${FORGED_WORKSPACE}` }]) {
      let built = 0;
      assert.throws(
        () => resolveWorkspaceContext(request("https://demo.example/api/jd-fit", headers), { env: { PUBLIC_DEMO: "true" }, demoClient: () => (built++, DEMO_CLIENT) }),
        (error: unknown) => error instanceof WorkspaceUnavailableError && error.status === 401 && error.code === "demo-session-missing",
      );
      assert.equal(built, 0);
    }
  });

  it("never gives the demo mode a service-role context", () => {
    assert.throws(() => serviceWorkspace("eval", "not-a-uuid", OWNER_CLIENT), /workspace UUID/);
    assert.equal(serviceWorkspace("template", "00000000-0000-0000-0000-000000000002", OWNER_CLIENT).mode, "template");
    assert.equal(isPublicDemo({ PUBLIC_DEMO: "true" }), true);
    assert.equal(isPublicDemo({}), false);
    assert.equal(isUuid(OWNER_WORKSPACE_ID), true);
  });
});

function sourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    if (!/\.tsx?$/.test(name) || /\.test\.tsx?$/.test(name)) return [];
    return [path];
  });
}

/** Test doubles and fixtures that build fake rows; they never reach a database. */
const TEST_HELPERS = new Set(["app/lib/ragQualityEvals/testSupport.ts", "app/lib/ragQualityEvals/corpus/fakeIngestion.ts", "app/lib/workspace/testing.ts"]);

describe("workspace scope of every query", () => {
  it("names workspace_id in every direct query and p_workspace_id in every scoped function call under app/", () => {
    const root = process.cwd();
    const unscoped = [...sourceFiles(join(root, "app/lib")), ...sourceFiles(join(root, "app/api"))]
      .map((path) => relative(root, path))
      .filter((file) => !TEST_HELPERS.has(file))
      .flatMap((file) => findUnscopedCalls(readFileSync(join(root, file), "utf8")).map((call) => `${file}:${call.line} ${call.kind} ${call.name}`));
    assert.deepEqual(unscoped, []);
  });

  it("catches a deliberately unfiltered query and a function call without the workspace", () => {
    const source = `
      const ok = await client.from("experience_sources").select("*").eq("workspace_id", ws).eq("id", id);
      const insert = await client.from("experience_revisions").insert({ ...row, workspace_id: ws });
      const leak = await client
        .from("document_chunks")
        .select("*")
        .eq("parent_id", parentId);
      const other = await client.from("not_a_workspace_table").select("*");
      await client.rpc("delete_experience_source", { p_source_id: id });
      await client.rpc("publish_experience_revision", { p_workspace_id: ws, p_source_id: id });
      await client.rpc("create_eval_workspace");
    `;
    assert.deepEqual(
      findUnscopedCalls(source).map((call) => `${call.kind} ${call.name}`),
      ["table document_chunks", "function delete_experience_source"],
    );
  });

  it("does not accept a workspace_id that appears only in a later statement", () => {
    const source = `const rows = await client.from("parent_documents").select("*");\nconst note = "workspace_id";`;
    assert.deepEqual(findUnscopedCalls(source).map((call) => call.name), ["parent_documents"]);
  });
});
