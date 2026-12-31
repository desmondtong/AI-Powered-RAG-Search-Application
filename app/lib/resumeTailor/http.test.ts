import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { OWNER_WORKSPACE_ID, type WorkspaceContext } from "../workspace";
import { RESUME_TAILOR_DEFAULT, resumeTailorSettings } from "./config";
import { TailorResponseSchema } from "./contracts";
import { resumeTailorRoutes, type ResumeTailorRouteOptions } from "./http";
import { approval, bullet, scriptedAgents, testReads, testRequest } from "./testing";

const URL = "http://localhost:3000/api/resume-tailor";
const good = testRequest([{ text: "Build pipelines", cites: ["job-1"] }]);
const post = (body: unknown, headers: Record<string, string> = {}) => new Request(URL, { method: "POST", headers, body: typeof body === "string" ? body : JSON.stringify(body) });
const errorOf = async (response: Response) => [response.status, ((await response.json()) as { error: { code: string } }).error.code];

/** A workspace whose only allowed call is the quota. */
function setup(options: { mode?: "owner" | "demo"; quota?: unknown; active?: boolean; writer?: unknown[] } & Pick<ResumeTailorRouteOptions, "enabled"> = {}) {
  const calls: unknown[] = [];
  const client = {
    rpc: async (name: string, args: unknown) => {
      calls.push([name, args]);
      return options.quota ?? { data: { allowed: true }, error: null };
    },
  };
  const agents = scriptedAgents(options.writer ?? [{ bullets: [bullet("Cut build time by 40%.", ["E1"])] }], approval);
  const reads = testReads([{ id: "job", period: ["2020", "2022"], passages: [{ text: "Cut the build time by 40 percent." }] }], { active: options.active });
  const routes = resumeTailorRoutes({
    workspace: { mode: options.mode ?? "owner", workspaceId: OWNER_WORKSPACE_ID, client } as unknown as WorkspaceContext,
    enabled: options.enabled ?? (() => true),
    tailoring: { client: agents.client, reads, settings: resumeTailorSettings({}) },
  });
  return { routes, calls, reads, seen: agents.seen };
}

describe("resume tailor routes", () => {
  const { error } = console;
  const before = { ...process.env };
  afterEach(() => {
    console.error = error;
    process.env = { ...before };
  });

  it("says whether tailoring is offered, reading the setting on each request", async () => {
    const routes = resumeTailorRoutes();
    const enabled = async () => ((await (await routes.status(new Request(URL))).json()) as { enabled: boolean }).enabled;
    delete process.env.RESUME_TAILOR;
    assert.equal(await enabled(), RESUME_TAILOR_DEFAULT === "on");
    for (const setting of ["off", "on"]) {
      process.env.RESUME_TAILOR = setting;
      assert.equal(await enabled(), setting === "on");
    }
    assert.deepEqual(await errorOf(await routes.status(new Request(URL, { headers: { "sec-fetch-site": "cross-site" } }))), [403, "cross-origin-rejected"]);
  });

  it("returns a valid result, and takes the demo quota once", async () => {
    const owner = setup();
    const response = await owner.routes.tailor(post(good));
    assert.equal(response.status, 200);
    assert.equal(TailorResponseSchema.parse(await response.json()).bullets.length, 1);
    assert.deepEqual(owner.calls, []);
    const demo = setup({ mode: "demo" });
    assert.equal((await demo.routes.tailor(post(good))).status, 200);
    assert.deepEqual(demo.calls, [["consume_demo_quota", { p_kind: "resume_tailor", p_workspace_limit: 3, p_global_cap: 300 }]]);
  });

  it("refuses before any evidence read, quota or model call", async () => {
    const cases: Array<[Request, [number, string], (() => boolean)?]> = [
      [post(good, { origin: "https://evil.example" }), [403, "cross-origin-rejected"]],
      [post(good), [404, "tailoring-disabled"], () => false],
      [post("{oops"), [400, "invalid-request"]],
      [post({ ...good, workspace_id: OWNER_WORKSPACE_ID }), [400, "unsupported-request-field"]],
      [post("x".repeat(128 * 1024 + 1)), [413, "request-too-large"]],
      [post(good, { "content-length": "999999" }), [413, "request-too-large"]],
    ];
    for (const [request, expected, enabled] of cases) {
      const { routes, calls, reads, seen } = setup({ mode: "demo", enabled });
      assert.deepEqual(await errorOf(await routes.tailor(request)), expected);
      assert.deepEqual([calls.length, reads.calls.length, seen.writer.length], [0, 0, 0], expected[1]);
    }
  });

  it("refuses over the limit and the daily cap, and when the quota is unavailable, without a model call", async () => {
    console.error = () => undefined;
    const cases: Array<[unknown, [number, string]]> = [
      [{ data: { allowed: false, limit: "workspace" }, error: null }, [429, "demo-quota-reached"]],
      [{ data: { allowed: false, limit: "global" }, error: null }, [429, "demo-capacity-reached"]],
      [{ data: null, error: { message: "secret host db-1" } }, [500, "tailoring-failed"]],
    ];
    for (const [quota, expected] of cases) {
      const { routes, seen } = setup({ mode: "demo", quota });
      const response = await routes.tailor(post(good));
      assert.doesNotMatch(await response.clone().text(), /secret/);
      assert.deepEqual(await errorOf(response), expected);
      assert.equal(seen.writer.length, 0);
    }
  });

  it("uses no quota when there is nothing to tailor", async () => {
    const { routes, calls, seen } = setup({ mode: "demo" });
    const response = await routes.tailor(post({ requirements: [] }));
    assert.equal(((await response.json()) as { status: string }).status, "nothing_to_tailor");
    assert.deepEqual([calls.length, seen.writer.length], [0, 0]);
  });

  it("reports a failure without internal details", async () => {
    console.error = () => undefined;
    const response = await setup({ writer: [new Error("key abc123"), new Error("key abc123")] }).routes.tailor(post(good));
    const text = await response.text();
    assert.deepEqual([response.status, JSON.parse(text).error.code, JSON.parse(text).error.retryable], [502, "draft-failed", true]);
    assert.doesNotMatch(text, /abc123/);
  });
});
