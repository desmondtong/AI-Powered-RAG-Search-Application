/* eslint-disable @typescript-eslint/no-require-imports */
import assert from "node:assert/strict";
import Module from "node:module";
import { describe, it } from "node:test";
import { WORKSPACE_ID_HEADER } from "./constants";
import { withDemoErrorRecording, type DemoErrorRecordingOptions, type DemoStep } from "./demoErrors";

const DEMO_WORKSPACE = "d0000000-0000-4000-8000-0000000000e1";
const DEMO_ENV = { PUBLIC_DEMO: "true" };

function demoRequest(url = "https://demo.example/api/experiences", init: RequestInit = {}) {
  return new Request(url, {
    method: "POST",
    ...init,
    headers: { origin: new URL(url).origin, [WORKSPACE_ID_HEADER]: DEMO_WORKSPACE, ...(init.headers ?? {}) },
  });
}

function recorder() {
  const recorded: DemoStep[] = [];
  const logs: string[] = [];
  const options = (env: Record<string, string | undefined>): DemoErrorRecordingOptions => ({
    env,
    record: async (_request, step) => void recorded.push(step),
    log: (message) => void logs.push(message),
  });
  return { recorded, logs, options };
}

describe("demo error recording", () => {
  it("records a server error in demo mode and returns the response unchanged", async () => {
    const { recorded, options } = recorder();
    const failing = new Response("boom", { status: 502 });
    const handler = withDemoErrorRecording("parse", async () => failing, options(DEMO_ENV));
    assert.equal(await handler(demoRequest()), failing);
    assert.deepEqual(recorded, ["parse"]);
  });

  it("records nothing for a success or a client error", async () => {
    const { recorded, options } = recorder();
    for (const status of [200, 201, 400, 401, 404, 413, 429]) {
      await withDemoErrorRecording("upload", async () => new Response(null, { status }), options(DEMO_ENV))(demoRequest());
    }
    assert.deepEqual(recorded, []);
  });

  it("never records on the owner service", async () => {
    const { recorded, options } = recorder();
    await withDemoErrorRecording("index", async () => new Response(null, { status: 500 }), options({}))(demoRequest());
    assert.deepEqual(recorded, []);
  });

  it("records nothing for a demo request without a workspace", async () => {
    const { recorded, options } = recorder();
    const request = new Request("https://demo.example/api/jd-fit", { method: "POST" });
    await withDemoErrorRecording("fit_check", async () => new Response(null, { status: 500 }), options(DEMO_ENV))(request);
    assert.deepEqual(recorded, []);
  });

  it("only logs when recording fails", async () => {
    const logs: string[] = [];
    const handler = withDemoErrorRecording("extract", async () => new Response(null, { status: 500 }), {
      env: DEMO_ENV,
      record: async () => Promise.reject(new Error("offline")),
      log: (message) => void logs.push(message),
    });
    assert.equal((await handler(demoRequest())).status, 500);
    assert.deepEqual(logs, ["Recording a demo extract error failed: offline"]);
  });
});

// Route tests: the real route modules, with the service mocked to fail and the recorder bound to a spy.
function mockCompiledModule(resolvedPath: string, exports: Record<string, unknown>) {
  const mockModule = new Module(resolvedPath);
  mockModule.filename = resolvedPath;
  mockModule.loaded = true;
  mockModule.exports = exports;
  require.cache[resolvedPath] = mockModule;
}

async function withRoute<T>(
  routePath: string,
  mocks: Record<string, Record<string, unknown>>,
  env: Record<string, string | undefined>,
  run: (route: Record<string, unknown>, recorded: DemoStep[]) => Promise<T>,
) {
  const workspacePath = require.resolve("./index");
  const routeResolved = require.resolve(routePath);
  const mockPaths = Object.keys(mocks).map((path) => require.resolve(path));
  const saved = new Map([workspacePath, routeResolved, ...mockPaths].map((path) => [path, require.cache[path]]));
  const recorded: DemoStep[] = [];
  delete require.cache[routeResolved];
  const realWorkspace = require("./index") as typeof import("./index");
  mockCompiledModule(workspacePath, {
    ...realWorkspace,
    resolveWorkspaceContext: () => ({ mode: "demo", workspaceId: DEMO_WORKSPACE, client: {} }),
    withDemoErrorRecording: (step: DemoStep, handler: (request: Request, ...args: unknown[]) => Promise<Response>) =>
      realWorkspace.withDemoErrorRecording(step, handler, { env, record: async (_request, recordedStep) => void recorded.push(recordedStep) }),
  });
  Object.values(mocks).forEach((exports, index) => mockCompiledModule(mockPaths[index], exports));
  try {
    return await run(require(routeResolved), recorded);
  } finally {
    for (const [path, previous] of saved) {
      delete require.cache[path];
      if (previous) require.cache[path] = previous;
    }
  }
}

const fail = async () => {
  throw new Error("database unavailable");
};
const context = { params: Promise.resolve({ id: "11111111-1111-4111-8111-111111111111" }) };
const SERVICE = "../experience/apiService";

const ROUTES: Array<{ step: DemoStep; path: string; mocks: Record<string, Record<string, unknown>>; request: () => Request }> = [
  {
    step: "upload",
    path: "../../api/experiences/route",
    mocks: { [SERVICE]: { uploadExperienceSourceFromFile: fail, listExperienceSources: fail } },
    request: () => {
      const form = new FormData();
      form.set("file", new File([Buffer.from("docx")], "cv.docx"));
      return demoRequest("https://demo.example/api/experiences", { body: form });
    },
  },
  {
    step: "extract",
    path: "../../api/experiences/[id]/extract/route",
    mocks: { [SERVICE]: { extractExperienceSource: fail } },
    request: () => demoRequest("https://demo.example/api/experiences/x/extract"),
  },
  {
    step: "parse",
    path: "../../api/experiences/[id]/parse/route",
    mocks: { [SERVICE]: { parseExperienceSource: fail } },
    request: () => demoRequest("https://demo.example/api/experiences/x/parse"),
  },
  {
    step: "index",
    path: "../../api/experiences/[id]/index/route",
    mocks: { [SERVICE]: { indexExperienceRevision: fail } },
    request: () => demoRequest("https://demo.example/api/experiences/x/index", { body: "{}" }),
  },
  {
    step: "fit_check",
    path: "../../api/jd-fit/route",
    mocks: { "../jdFit/http": { handleJdFitRequest: async () => Response.json({ error: {} }, { status: 500 }) } },
    request: () => demoRequest("https://demo.example/api/jd-fit", { body: "{}" }),
  },
];

type RouteHandler = (request: Request, routeContext?: unknown) => Promise<Response>;

describe("demo error recording in the visitor's routes", () => {
  for (const route of ROUTES) {
    it(`records a ${route.step} server error in demo mode`, async () => {
      await withRoute(route.path, route.mocks, DEMO_ENV, async (module, recorded) => {
        const response = await (module.POST as RouteHandler)(route.request(), context);
        assert.equal(response.status, 500);
        assert.deepEqual(recorded, [route.step]);
      });
    });

    it(`never records a ${route.step} server error on the owner service`, async () => {
      await withRoute(route.path, route.mocks, {}, async (module, recorded) => {
        assert.equal((await (module.POST as RouteHandler)(route.request(), context)).status, 500);
        assert.deepEqual(recorded, []);
      });
    });
  }

  it("records nothing for a client error", async () => {
    const parse = ROUTES.find((route) => route.step === "parse")!;
    await withRoute(parse.path, parse.mocks, DEMO_ENV, async (module, recorded) => {
      const crossSite = demoRequest("https://demo.example/api/experiences/x/parse", { headers: { origin: "https://evil.example" } });
      const response = await (module.POST as RouteHandler)(crossSite, context);
      assert.ok(response.status >= 400 && response.status < 500, `expected a 4xx, got ${response.status}`);
      assert.deepEqual(recorded, []);
    });
  });
});
