import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BUCKET, restClient, runCleanup } from "./demo-cleanup.mjs";

/** An in-memory project: workspaces with files, rows and auth users. */
function fakeProject() {
  const now = Date.parse("2026-12-19T12:00:00Z");
  const state = {
    workspaces: [
      { id: "w-expired-demo", kind: "demo", auth_user_id: "u1", expires_at: "2026-12-19T00:00:00Z", sources: 2 },
      { id: "w-expired-eval", kind: "eval", auth_user_id: null, expires_at: "2026-12-18T00:00:00Z", sources: 9 },
      { id: "w-live-demo", kind: "demo", auth_user_id: "u2", expires_at: "2026-12-20T00:00:00Z", sources: 1 },
      { id: "w-owner", kind: "owner", auth_user_id: null, expires_at: null, sources: 40 },
    ],
    files: ["w-expired-demo/sources/a.docx", "w-expired-demo/sources/b.docx", "w-live-demo/sources/c.docx", "sources/owner.docx"],
    users: new Set(["u1", "u2"]),
    expiredConversations: 3,
    calls: [],
  };
  const client = {
    rpc: async (fn, args) => {
      state.calls.push(fn);
      if (fn === "list_expired_workspaces") {
        return { data: state.workspaces.filter((w) => w.expires_at && Date.parse(w.expires_at) <= now && ["demo", "eval"].includes(w.kind)), error: null };
      }
      if (fn === "list_workspace_storage_objects") {
        return { data: state.files.filter((name) => name.startsWith(`${args.p_workspace_id}/`)).map((name) => ({ name })), error: null };
      }
      if (fn === "prune_agent_threads") {
        const removed = state.expiredConversations;
        state.expiredConversations = 0;
        return { data: removed, error: null };
      }
      if (fn === "prune_demo_analytics") return { data: { visits: 2, days: 1 }, error: null };
      if (fn === "delete_workspace") {
        const target = state.workspaces.find((w) => w.id === args.p_workspace_id);
        state.workspaces = state.workspaces.filter((w) => w !== target);
        return { data: target ? { deleted: true, sources: target.sources } : { deleted: false }, error: null };
      }
      throw new Error(`unexpected ${fn}`);
    },
    storage: {
      from: (bucket) => ({
        remove: async (names) => {
          assert.equal(bucket, BUCKET);
          state.calls.push("remove");
          state.files = state.files.filter((name) => !names.includes(name));
          return { data: names, error: null };
        },
      }),
    },
    auth: {
      admin: {
        deleteUser: async (id) => {
          state.calls.push("deleteUser");
          if (!state.users.delete(id)) return { data: null, error: { status: 404, code: "user_not_found", message: "User not found" } };
          return { data: {}, error: null };
        },
      },
    },
  };
  return { state, client };
}

describe("demo cleanup job", () => {
  it("removes only expired demo and evaluation workspaces: files, rows and the visitor's auth user", async () => {
    const { state, client } = fakeProject();
    const result = await runCleanup(client);
    assert.deepEqual(result.failed, []);
    assert.deepEqual(result.cleaned.map((entry) => [entry.workspace_id, entry.files, entry.sources]), [["w-expired-demo", 2, 2], ["w-expired-eval", 0, 9]]);
    assert.deepEqual(state.workspaces.map((w) => w.id), ["w-live-demo", "w-owner"]);
    assert.deepEqual(state.files, ["w-live-demo/sources/c.docx", "sources/owner.docx"]);
    assert.deepEqual([...state.users], ["u2"]);
    assert.deepEqual(result.prune, { visits: 2, days: 1 }, "analytics past retention are pruned after the workspaces");
    assert.equal(state.calls.at(-1), "prune_demo_analytics");
    assert.deepEqual(result.conversations, { removed: 3 });
  });

  it("reports a failure to remove expired conversations and still does the rest", async () => {
    const { client } = fakeProject();
    for (const fail of [async () => ({ data: null, error: { message: "timeout" } }), async () => { throw new Error("timeout"); }]) {
      const failing = { ...client, rpc: async (fn, args) => (fn === "prune_agent_threads" ? fail() : client.rpc(fn, args)) };
      const result = await runCleanup(failing);
      assert.match(result.conversations.error, /timeout/);
      assert.deepEqual([result.failed, result.prune], [[], { visits: 2, days: 1 }]);
    }
  });

  it("reports a prune failure without failing the workspace results", async () => {
    const { state, client } = fakeProject();
    const failing = { ...client, rpc: async (fn, args) => (fn === "prune_demo_analytics" ? { data: null, error: { message: "permission denied" } } : client.rpc(fn, args)) };
    const result = await runCleanup(failing);
    assert.deepEqual(result.failed, []);
    assert.deepEqual(result.cleaned.map((entry) => entry.workspace_id), ["w-expired-demo", "w-expired-eval"]);
    assert.deepEqual(result.prune, { error: "prune analytics: permission denied" });
    assert.deepEqual(state.workspaces.map((w) => w.id), ["w-live-demo", "w-owner"]);
  });

  it("reports a prune call that throws instead of failing the run", async () => {
    const { client } = fakeProject();
    const throwing = { ...client, rpc: async (fn, args) => (fn === "prune_demo_analytics" ? Promise.reject(new Error("network down")) : client.rpc(fn, args)) };
    const result = await runCleanup(throwing);
    assert.deepEqual(result.prune, { error: "network down" });
  });

  it("is a no-op on a second run", async () => {
    const { state, client } = fakeProject();
    await runCleanup(client);
    state.calls.length = 0;
    const second = await runCleanup(client);
    assert.deepEqual(second, { cleaned: [], failed: [], conversations: { removed: 0 }, prune: { visits: 2, days: 1 } });
    assert.deepEqual(state.calls, ["list_expired_workspaces", "prune_agent_threads", "prune_demo_analytics"]);
  });

  it("finishes a workspace whose visitor was already deleted, and reports a failure without stopping the others", async () => {
    const { state, client } = fakeProject();
    state.users.delete("u1");
    const failing = { ...client, rpc: async (fn, args) => (fn === "delete_workspace" && args.p_workspace_id === "w-expired-eval" ? { data: null, error: { message: "timeout" } } : client.rpc(fn, args)) };
    const result = await runCleanup(failing);
    assert.deepEqual(result.cleaned.map((entry) => entry.workspace_id), ["w-expired-demo"]);
    assert.deepEqual(result.failed, [{ workspace_id: "w-expired-eval", error: "delete rows: timeout" }]);
    const retry = await runCleanup(client);
    assert.deepEqual(retry.cleaned.map((entry) => entry.workspace_id), ["w-expired-eval"]);
  });
});

describe("demo cleanup REST client", () => {
  it("sends service-role calls to the PostgREST, Storage and Auth admin endpoints", async () => {
    const requests = [];
    const fake = async (url, init) => {
      requests.push([init.method, url, init.body ?? null, init.headers.authorization]);
      if (url.endsWith("/auth/v1/admin/users/u-gone")) return new Response(JSON.stringify({ code: "user_not_found", msg: "User not found" }), { status: 404 });
      return new Response(JSON.stringify([{ id: "w" }]), { status: 200 });
    };
    const client = restClient("https://example.supabase.co/", "service-key", fake);
    assert.deepEqual(await client.rpc("list_expired_workspaces"), { data: [{ id: "w" }], error: null });
    await client.storage.from(BUCKET).remove(["w/sources/a.docx"]);
    const gone = await client.auth.admin.deleteUser("u-gone");
    assert.deepEqual(gone.error, { status: 404, code: "user_not_found", message: "User not found" });
    assert.deepEqual(requests, [
      ["POST", "https://example.supabase.co/rest/v1/rpc/list_expired_workspaces", "{}", "Bearer service-key"],
      ["DELETE", "https://example.supabase.co/storage/v1/object/experience-sources", '{"prefixes":["w/sources/a.docx"]}', "Bearer service-key"],
      ["DELETE", "https://example.supabase.co/auth/v1/admin/users/u-gone", null, "Bearer service-key"],
    ]);
  });
});
