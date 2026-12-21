import { createServerClient } from "@supabase/ssr";
import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { DEMO_RENEWED_COOKIE, WORKSPACE_EXPIRES_AT_HEADER, WORKSPACE_HEADERS, WORKSPACE_ID_HEADER, isUuid } from "./constants";
import { demoClientConfig, type WorkspaceContext } from "./context";
import { lookupGeo } from "./demoGeo";
import { clientAddress, parseUserAgent, resolveSource, type DemoVisit } from "./demoVisit";

/** What `ensure_demo_workspace` returns for the visitor's session. */
export interface DemoWorkspaceStatus {
  workspace_id: string;
  expires_at: string;
  status: "created" | "active" | "expired";
}

interface CookieToSet {
  name: string;
  value: string;
  options?: Parameters<NextResponse["cookies"]["set"]>[2];
}

export interface DemoProxyDependencies {
  env?: Record<string, string | undefined>;
  /** Builds the visitor-session client; `onSetCookies` receives every auth cookie it writes. */
  createClient?: (request: NextRequest, onSetCookies: (cookies: CookieToSet[]) => void) => SupabaseClient;
  /** Seeds a new workspace; defaults to the pipeline replay in demoSeed.ts, loaded only when needed. */
  seed?: (workspace: WorkspaceContext) => Promise<unknown>;
  /** Works out a new visitor's details (demo analytics); defaults to `buildDemoVisit` with the offline geo lookup. */
  visit?: (request: NextRequest) => DemoVisit;
  /** Counts a page load whose anonymous sign-in was refused, through a session-less client. */
  recordSignInRefused?: () => Promise<void>;
  log?: (message: string) => void;
}

/**
 * A new visitor's details (design D2): source, device and rough location. The IP address is used only for the offline
 * lookup inside `lookupGeo` and is never returned or stored.
 */
export function buildDemoVisit(request: NextRequest, geo: typeof lookupGeo = lookupGeo): DemoVisit {
  const headers = request.headers;
  return {
    source: resolveSource(request.nextUrl, headers.get("referer")),
    ...parseUserAgent(headers.get("user-agent")),
    ...geo(clientAddress(headers.get("x-forwarded-for"))),
  };
}

async function defaultRecordSignInRefused(env?: Record<string, string | undefined>) {
  const config = demoClientConfig(env);
  const client = createSupabaseClient(config.url, config.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { error } = await client.rpc("record_demo_signin_refused");
  if (error) throw new Error(error.message);
}

function defaultClient(request: NextRequest, onSetCookies: (cookies: CookieToSet[]) => void, env?: Record<string, string | undefined>) {
  const config = demoClientConfig(env);
  return createServerClient(config.url, config.publishableKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookies) => onSetCookies(cookies as CookieToSet[]),
    },
  }) as unknown as SupabaseClient;
}

async function defaultSeed(workspace: WorkspaceContext) {
  const { seedDemoWorkspace } = await import("./demoSeed");
  return seedDemoWorkspace(workspace);
}

/** A full page load, the only request that waits for seeding; API calls and assets never do. */
export function isDocumentNavigation(request: NextRequest) {
  if (request.method !== "GET" || request.nextUrl.pathname.startsWith("/api/")) return false;
  const destination = request.headers.get("sec-fetch-dest");
  if (destination) return destination === "document";
  return (request.headers.get("accept") ?? "").includes("text/html") && !request.headers.has("rsc");
}

/** Link previews, search crawlers and uptime checks: they never get a session, so they cannot use up anonymous sign-ins. */
const AUTOMATED_AGENT = /bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|whatsapp|curl|wget|python-requests/i;

/**
 * Only a person opening a page may start a session. Every other request without one (API calls, client navigations,
 * prefetches, HEAD probes, automated agents) goes ahead without a workspace, so a burst of requests sent before the
 * first response set the cookie cannot each create a user and workspace.
 */
export function maySignIn(request: NextRequest) {
  return isDocumentNavigation(request) && !AUTOMATED_AGENT.test(request.headers.get("user-agent") ?? "");
}

/** The auth service refused to start an anonymous session (for example its sign-in rate limit). */
class SignInRefusedError extends Error {}

async function signInAnonymously(client: SupabaseClient) {
  const { data, error } = await client.auth.signInAnonymously();
  if (error || !data.user) throw new SignInRefusedError(`Anonymous sign-in failed: ${error?.message ?? "no user returned"}`);
}

/**
 * Verifies the session with the auth server (a forged or expired cookie fails here) and starts one when allowed.
 * Returns "none" when there is no session and none may be started, "new" when this request started it.
 */
async function ensureAnonymousSession(client: SupabaseClient, allowSignIn: boolean): Promise<"none" | "existing" | "new"> {
  const { data, error } = await client.auth.getUser();
  if (!error && data.user?.is_anonymous) return "existing";
  if (!allowSignIn) return "none";
  if (data.user && !data.user.is_anonymous) await client.auth.signOut({ scope: "local" });
  await signInAnonymously(client);
  return "new";
}

/** A new session has a new workspace, so only then is the visit passed; for an existing one it would be ignored. */
async function ensureWorkspace(client: SupabaseClient, visit?: DemoVisit): Promise<DemoWorkspaceStatus> {
  const { data, error } = visit
    ? await client.rpc("ensure_demo_workspace", { p_visit: visit })
    : await client.rpc("ensure_demo_workspace");
  const status = data as DemoWorkspaceStatus | null;
  if (error || !status || !isUuid(status.workspace_id)) {
    throw new Error(`ensure_demo_workspace failed: ${error?.message ?? "no workspace returned"}`);
  }
  return status;
}

/**
 * Demo-mode request handling (design D3). Strips any workspace headers the request arrived with, makes sure the visitor
 * has a verified anonymous session and an unexpired workspace (seeding a new one on a page load, replacing an expired
 * one with a fresh session), then forwards the request with the workspace headers set. Any failure forwards the request
 * without them, so route handlers fail closed.
 */
export async function handleDemoProxy(request: NextRequest, dependencies: DemoProxyDependencies = {}) {
  const log = dependencies.log ?? ((message: string) => console.error(message));
  const written: CookieToSet[] = [];
  const onSetCookies = (cookies: CookieToSet[]) => {
    for (const cookie of cookies) {
      request.cookies.set(cookie.name, cookie.value);
      written.push(cookie);
    }
  };

  let workspace: DemoWorkspaceStatus | null = null;
  let renewed = false;
  try {
    const client = dependencies.createClient
      ? dependencies.createClient(request, onSetCookies)
      : defaultClient(request, onSetCookies, dependencies.env);
    const allowSignIn = maySignIn(request);
    const visit = () => (dependencies.visit ?? buildDemoVisit)(request);
    const session = await ensureAnonymousSession(client, allowSignIn);
    if (session !== "none") workspace = await ensureWorkspace(client, session === "new" ? visit() : undefined);
    if (workspace?.status === "expired" && !allowSignIn) {
      // Renewal signs in a new user, so it waits for a page load; until then requests fail closed.
      workspace = null;
    } else if (workspace?.status === "expired") {
      await client.auth.signOut({ scope: "local" });
      await signInAnonymously(client);
      workspace = await ensureWorkspace(client, visit());
      renewed = true;
    }
    if (workspace?.status === "created" && isDocumentNavigation(request)) {
      try {
        await (dependencies.seed ?? defaultSeed)({ mode: "demo", workspaceId: workspace.workspace_id, client });
      } catch (error) {
        // The workspace stays `created`, so the next page load tries again; meanwhile it simply starts empty.
        log(`Demo seeding failed: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
  } catch (error) {
    log(`Demo session setup failed: ${error instanceof Error ? error.message : String(error)}`);
    workspace = null;
    if (error instanceof SignInRefusedError) {
      // Only a page load allowed to sign in gets here. Counting is best effort and never changes the response.
      try {
        await (dependencies.recordSignInRefused ?? (() => defaultRecordSignInRefused(dependencies.env)))();
      } catch (recordError) {
        log(`Recording a refused demo sign-in failed: ${recordError instanceof Error ? recordError.message : String(recordError)}`);
      }
    }
  }

  // Built after the auth calls, so the forwarded cookie header carries any refreshed or new session.
  const headers = new Headers(request.headers);
  for (const name of WORKSPACE_HEADERS) headers.delete(name);
  if (workspace) {
    headers.set(WORKSPACE_ID_HEADER, workspace.workspace_id);
    headers.set(WORKSPACE_EXPIRES_AT_HEADER, workspace.expires_at);
  }
  const response = NextResponse.next({ request: { headers } });
  // Session cookies are pinned: page scripts cannot read them, other sites cannot make the browser send them, and they
  // travel only over HTTPS in production. Nothing in the browser needs them: every Supabase call is made on the server.
  const secure = request.nextUrl.protocol === "https:";
  for (const cookie of written) {
    response.cookies.set(cookie.name, cookie.value, { ...cookie.options, httpOnly: true, sameSite: "lax", secure, path: "/" });
  }
  if (renewed) {
    response.cookies.set(DEMO_RENEWED_COOKIE, "1", {
      path: "/",
      maxAge: 300,
      sameSite: "lax",
      secure: request.nextUrl.protocol === "https:",
    });
  }
  return response;
}
