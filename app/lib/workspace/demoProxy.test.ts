import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { NextRequest } from "next/server";
import { proxy } from "../../../proxy";
import { DEMO_RENEWED_COOKIE, WORKSPACE_EXPIRES_AT_HEADER, WORKSPACE_ID_HEADER } from "./constants";
import { handleDemoProxy, type DemoProxyDependencies, type DemoWorkspaceStatus } from "./demoProxy";

const FIRST = "a0000000-0000-4000-8000-00000000000a";
const SECOND = "c0000000-0000-4000-8000-00000000000c";
const FORGED = "b0000000-0000-4000-8000-00000000000b";

interface FakeAuthState {
  user: { id: string; is_anonymous: boolean } | null;
  getUserError?: boolean;
  workspaces: DemoWorkspaceStatus[];
}

function fakeClient(state: FakeAuthState, onSetCookies: (cookies: Array<{ name: string; value: string }>) => void) {
  const calls: string[] = [];
  const client = {
    auth: {
      getUser: async () => {
        calls.push("getUser");
        if (state.getUserError) return { data: { user: null }, error: { message: "invalid JWT" } };
        return { data: { user: state.user }, error: null };
      },
      signInAnonymously: async () => {
        calls.push("signInAnonymously");
        state.user = { id: `anon-${calls.length}`, is_anonymous: true };
        onSetCookies([{ name: "sb-test-auth-token", value: `session-${calls.length}` }]);
        return { data: { user: state.user }, error: null };
      },
      signOut: async () => {
        calls.push("signOut");
        state.user = null;
        onSetCookies([{ name: "sb-test-auth-token", value: "" }]);
        return { error: null };
      },
    },
    rpc: async (fn: string) => {
      calls.push(fn);
      return { data: state.workspaces.shift() ?? null, error: null };
    },
  } as unknown as SupabaseClient;
  return { client, calls };
}

function page(headers: Record<string, string> = {}, path = "/experience") {
  return new NextRequest(`https://demo.example${path}`, {
    headers: { accept: "text/html", "sec-fetch-dest": "document", [WORKSPACE_ID_HEADER]: FORGED, ...headers },
  });
}

function forwarded(response: Response, name: string) {
  return response.headers.get(`x-middleware-request-${name}`);
}

function harness(state: FakeAuthState) {
  const seeded: string[] = [];
  const logs: string[] = [];
  let calls: string[] = [];
  const deps: DemoProxyDependencies = {
    createClient: (_request, onSetCookies) => {
      const built = fakeClient(state, onSetCookies);
      calls = built.calls;
      return built.client;
    },
    seed: async (workspace) => void seeded.push(workspace.workspaceId),
    log: (message) => void logs.push(message),
  };
  return { deps, seeded, logs, calls: () => calls };
}

const active = (id: string, status: DemoWorkspaceStatus["status"] = "active"): DemoWorkspaceStatus => ({
  workspace_id: id,
  expires_at: "2026-12-21T00:00:00.000Z",
  status,
});

describe("demo proxy", () => {
  it("starts a session for a new visitor, seeds the new workspace on a page load and forwards its headers", async () => {
    const state: FakeAuthState = { user: null, workspaces: [active(FIRST, "created")] };
    const { deps, seeded, calls } = harness(state);
    const response = await handleDemoProxy(page(), deps);
    assert.deepEqual(calls(), ["getUser", "signInAnonymously", "ensure_demo_workspace"]);
    assert.deepEqual(seeded, [FIRST]);
    assert.equal(forwarded(response, WORKSPACE_ID_HEADER), FIRST, "the forged header is replaced");
    assert.equal(forwarded(response, WORKSPACE_EXPIRES_AT_HEADER), "2026-12-21T00:00:00.000Z");
    const setCookie = response.headers.get("set-cookie") ?? "";
    assert.match(setCookie, /sb-test-auth-token=session-2/);
    assert.match(setCookie, /HttpOnly/i, "page scripts cannot read the session");
    assert.match(setCookie, /SameSite=lax/i);
    assert.match(setCookie, /Secure/i, "HTTPS only in production");
    assert.match(forwarded(response, "cookie") ?? "", /sb-test-auth-token=session-2/, "route handlers see the new session");
  });

  it("never seeds on an API call, which goes ahead with the unseeded workspace", async () => {
    const state: FakeAuthState = { user: { id: "anon", is_anonymous: true }, workspaces: [active(FIRST, "created")] };
    const { deps, seeded } = harness(state);
    const response = await handleDemoProxy(new NextRequest("https://demo.example/api/experiences", { headers: { accept: "*/*" } }), deps);
    assert.deepEqual(seeded, []);
    assert.equal(forwarded(response, WORKSPACE_ID_HEADER), FIRST);
  });

  it("starts no session for a request that is not a person opening a page", async () => {
    const requests: Array<[string, NextRequest]> = [
      ["API call", new NextRequest("https://demo.example/api/experiences", { headers: { accept: "*/*" } })],
      ["client navigation", new NextRequest("https://demo.example/experience", { headers: { accept: "*/*", rsc: "1", "sec-fetch-dest": "empty" } })],
      ["HEAD probe", new NextRequest("https://demo.example/", { method: "HEAD" })],
      ["link preview", page({ "user-agent": "Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)" })],
      ["crawler", page({ "user-agent": "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)" })],
      ["curl", page({ "user-agent": "curl/8.7.1" })],
    ];
    for (const [label, request] of requests) {
      const state: FakeAuthState = { user: null, workspaces: [active(FIRST, "created")] };
      const { deps, seeded, calls } = harness(state);
      const response = await handleDemoProxy(request, deps);
      assert.deepEqual(calls(), ["getUser"], `${label}: no sign-in and no workspace`);
      assert.deepEqual(seeded, [], label);
      assert.equal(forwarded(response, WORKSPACE_ID_HEADER), null, `${label}: fails closed, and the forged header is gone`);
      assert.equal(response.headers.get("set-cookie"), null, label);
    }
  });

  it("starts a session for a person's browser, headless or not", async () => {
    for (const agent of [
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36",
      "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/140.0.0.0 Safari/537.36",
    ]) {
      const state: FakeAuthState = { user: null, workspaces: [active(FIRST, "created")] };
      const { deps, calls } = harness(state);
      await handleDemoProxy(page({ "user-agent": agent }), deps);
      assert.deepEqual(calls(), ["getUser", "signInAnonymously", "ensure_demo_workspace"], agent);
    }
  });

  it("leaves renewing an expired workspace to the next page load", async () => {
    const state: FakeAuthState = { user: { id: "anon", is_anonymous: true }, workspaces: [active(FIRST, "expired")] };
    const { deps, calls } = harness(state);
    const response = await handleDemoProxy(new NextRequest("https://demo.example/api/experiences", { headers: { accept: "*/*" } }), deps);
    assert.deepEqual(calls(), ["getUser", "ensure_demo_workspace"]);
    assert.equal(forwarded(response, WORKSPACE_ID_HEADER), null);
    assert.equal(response.headers.get("set-cookie"), null);
  });

  it("reuses an active session and workspace without signing in or seeding", async () => {
    const state: FakeAuthState = { user: { id: "anon", is_anonymous: true }, workspaces: [active(FIRST)] };
    const { deps, seeded, calls } = harness(state);
    const response = await handleDemoProxy(page(), deps);
    assert.deepEqual(calls(), ["getUser", "ensure_demo_workspace"]);
    assert.deepEqual(seeded, []);
    assert.equal(forwarded(response, WORKSPACE_ID_HEADER), FIRST);
    assert.equal(response.headers.get("set-cookie"), null);
  });

  it("replaces an expired workspace with a fresh session and sets the one-time notice cookie", async () => {
    const state: FakeAuthState = { user: { id: "anon", is_anonymous: true }, workspaces: [active(FIRST, "expired"), active(SECOND, "created")] };
    const { deps, seeded, calls } = harness(state);
    const response = await handleDemoProxy(page(), deps);
    assert.deepEqual(calls(), ["getUser", "ensure_demo_workspace", "signOut", "signInAnonymously", "ensure_demo_workspace"]);
    assert.deepEqual(seeded, [SECOND]);
    assert.equal(forwarded(response, WORKSPACE_ID_HEADER), SECOND);
    assert.match(response.headers.get("set-cookie") ?? "", new RegExp(`${DEMO_RENEWED_COOKIE}=1`));
  });

  it("treats a tampered or unverifiable session cookie as no session", async () => {
    const state: FakeAuthState = { user: null, getUserError: true, workspaces: [active(FIRST)] };
    const { deps, calls } = harness(state);
    const response = await handleDemoProxy(page({ cookie: "sb-test-auth-token=forged" }), deps);
    assert.deepEqual(calls(), ["getUser", "signInAnonymously", "ensure_demo_workspace"]);
    assert.equal(forwarded(response, WORKSPACE_ID_HEADER), FIRST);
  });

  it("forwards no workspace header when setup fails, so route handlers fail closed", async () => {
    const state: FakeAuthState = { user: { id: "anon", is_anonymous: true }, workspaces: [] };
    const { deps, logs } = harness(state);
    const response = await handleDemoProxy(page(), deps);
    assert.equal(forwarded(response, WORKSPACE_ID_HEADER), null, "the forged header is stripped, not passed on");
    assert.equal(logs.length, 1);
  });

  it("keeps a failed seed from blocking the page", async () => {
    const state: FakeAuthState = { user: { id: "anon", is_anonymous: true }, workspaces: [active(FIRST, "created")] };
    const { deps, logs } = harness(state);
    const response = await handleDemoProxy(page(), { ...deps, seed: async () => Promise.reject(new Error("template missing")) });
    assert.equal(forwarded(response, WORKSPACE_ID_HEADER), FIRST);
    assert.match(logs[0], /template missing/);
  });

  it("does nothing on the owner service", async () => {
    const previous = process.env.PUBLIC_DEMO;
    delete process.env.PUBLIC_DEMO;
    try {
      const response = await proxy(page());
      assert.equal(response.headers.get("x-middleware-next"), "1");
      assert.equal(forwarded(response, WORKSPACE_ID_HEADER), null);
      assert.equal(response.headers.get("x-middleware-override-headers"), null, "request headers are left untouched");
      assert.equal(response.headers.get("set-cookie"), null);
    } finally {
      if (previous !== undefined) process.env.PUBLIC_DEMO = previous;
    }
  });
});
