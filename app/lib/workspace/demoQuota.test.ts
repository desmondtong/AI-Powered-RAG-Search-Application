import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { parseExperienceSource } from "../experience/apiService";
import { OWNER_WORKSPACE_ID } from "./constants";
import type { WorkspaceContext } from "./context";
import {
  DEMO_MAX_UPLOAD_BYTES,
  DemoQuotaError,
  assertDemoFileSize,
  assertDemoUploadLength,
  consumeDemoQuota,
  demoQuotaGuard,
  demoQuotaLimits,
} from "./demoQuota";

const VISITOR = "a0000000-0000-4000-8000-00000000000a";

function recordingClient(result: { data?: unknown; error?: { message: string } | null }) {
  const calls: Array<{ fn: string; args: unknown }> = [];
  const client = {
    rpc: async (fn: string, args: unknown) => {
      calls.push({ fn, args });
      return { data: result.data ?? null, error: result.error ?? null };
    },
    from: () => {
      throw new Error("no table read expected");
    },
  } as unknown as SupabaseClient;
  return { client, calls };
}

function demo(client: SupabaseClient): WorkspaceContext {
  return { mode: "demo", workspaceId: VISITOR, client };
}

const throwingClient = new Proxy({}, {
  get: (_target, property) => () => {
    throw new Error(`owner mode must not touch the client (${String(property)})`);
  },
}) as unknown as SupabaseClient;

describe("demo quotas", () => {
  it("uses the design defaults and reads overrides, ignoring invalid values", () => {
    assert.deepEqual(demoQuotaLimits({}), { parse: 10, index: 10, fit_check: 15, interview: 3, resume_tailor: 3, dailyCap: 300 });
    assert.deepEqual(demoQuotaLimits({ DEMO_DAILY_CAP: "0", DEMO_PARSE_LIMIT: "3", DEMO_INDEX_LIMIT: "-1", DEMO_FIT_CHECK_LIMIT: "x", DEMO_RESUME_TAILOR_LIMIT: "5" }), {
      parse: 3,
      index: 10,
      fit_check: 15,
      interview: 3,
      resume_tailor: 5,
      dailyCap: 0,
    });
  });

  it("never calls the quota function in owner, template or eval mode", async () => {
    for (const mode of ["owner", "template", "eval"] as const) {
      const workspace: WorkspaceContext = { mode, workspaceId: OWNER_WORKSPACE_ID, client: throwingClient };
      await consumeDemoQuota(workspace, "fit_check");
      assert.equal(demoQuotaGuard(workspace, "parse"), undefined);
    }
  });

  it("passes the kind and limits, and allows the step when the database does", async () => {
    const { client, calls } = recordingClient({ data: { allowed: true, kind: "parse", used: 1 } });
    await consumeDemoQuota(demo(client), "parse", { DEMO_DAILY_CAP: "0" });
    assert.deepEqual(calls, [{ fn: "consume_demo_quota", args: { p_kind: "parse", p_workspace_limit: 10, p_global_cap: 0 } }]);
  });

  it("refuses with 429 demo-quota-reached for the workspace limit and demo-capacity-reached for the daily cap", async () => {
    for (const [limit, code] of [["workspace", "demo-quota-reached"], ["global", "demo-capacity-reached"]] as const) {
      const { client } = recordingClient({ data: { allowed: false, limit, kind: "index" } });
      await assert.rejects(consumeDemoQuota(demo(client), "index"), (error: unknown) =>
        error instanceof DemoQuotaError && error.status === 429 && error.code === code && error.details.kind === "index");
    }
  });

  it("refuses when the quota cannot be checked, rather than letting a model call through", async () => {
    const { client } = recordingClient({ error: { message: "connection reset" } });
    await assert.rejects(consumeDemoQuota(demo(client), "fit_check"), /Failed to check the demo quota/);
    const { client: empty } = recordingClient({ data: null });
    await assert.rejects(consumeDemoQuota(demo(empty), "fit_check"), DemoQuotaError);
  });

  it("refuses a parse before the lease and before any model call", async () => {
    const { client, calls } = recordingClient({ data: { allowed: false, limit: "workspace" } });
    const workspace = demo(client);
    let generated = 0;
    await assert.rejects(
      parseExperienceSource("b0000000-0000-4000-8000-00000000000b", workspace, {
        beforeModelCall: demoQuotaGuard(workspace, "parse"),
      }),
      DemoQuotaError,
    );
    assert.deepEqual(calls.map((call) => call.fn), ["consume_demo_quota"], "no execution lease, no source read");
    // Seeding injects the template's content as the generator: no model call, so it is never metered.
    let metered = 0;
    await parseExperienceSource("b0000000-0000-4000-8000-00000000000b", workspace, {
      beforeModelCall: async () => void metered++,
      generate: async () => {
        generated += 1;
        throw new Error("unreachable");
      },
    }).catch(() => undefined);
    assert.equal(metered, 0);
    assert.equal(generated, 0, "the lease is refused by the fake before the generator runs");
  });

  it("limits demo uploads to 2 MB, from the declared length and from the parsed file", () => {
    const workspace = demo(throwingClient);
    const owner: WorkspaceContext = { mode: "owner", workspaceId: OWNER_WORKSPACE_ID, client: throwingClient };
    const big = new Request("https://demo.example/api/experiences", { method: "POST", headers: { "content-length": String(DEMO_MAX_UPLOAD_BYTES * 2) } });
    assert.throws(() => assertDemoUploadLength(big, workspace), (error: unknown) =>
      error instanceof Error && (error as { status?: number }).status === 413 && (error as { code?: string }).code === "file-too-large");
    assertDemoUploadLength(big, owner);
    assertDemoUploadLength(new Request("https://demo.example/api/experiences", { method: "POST", headers: { "content-length": "1000" } }), workspace);
    const file = new File([new Uint8Array(DEMO_MAX_UPLOAD_BYTES + 1)], "big.docx");
    assert.throws(() => assertDemoFileSize(file, workspace), /2 MB/);
    assertDemoFileSize(file, owner);
    assertDemoFileSize(new File([new Uint8Array(10)], "small.docx"), workspace);
  });
});
