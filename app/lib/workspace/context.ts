import { createServerClient, parseCookieHeader } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseAdminClient } from "../supabaseServer";
import { OWNER_WORKSPACE_ID, WORKSPACE_ID_HEADER, isPublicDemo, isUuid } from "./constants";

/**
 * - `owner`: the IAP-protected service, service-role client, the owner workspace.
 * - `demo`: the public service, a visitor-session client (RLS applies), the visitor's own workspace.
 * - `template` and `eval`: scripts and the evaluation harness, service-role client, a named workspace.
 */
export type WorkspaceMode = "owner" | "demo" | "template" | "eval";

/**
 * Who a request acts for. Every service function takes one, adds `workspace_id` to each direct query and passes
 * `p_workspace_id` to each database function. On the service-role paths that filter is the only lock; on the demo
 * path RLS is the second.
 */
export interface WorkspaceContext {
  readonly mode: WorkspaceMode;
  readonly workspaceId: string;
  readonly client: SupabaseClient;
}

/** The demo session is missing or the proxy did not run: the request fails closed. */
/** A demo-mode refusal with its own public code and status; the API error mappers pass it through as is. */
export class WorkspaceRequestError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details: Record<string, unknown>;

  constructor(code: string, status: number, message: string, details: Record<string, unknown> = {}) {
    super(message);
    this.name = "WorkspaceRequestError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export class WorkspaceUnavailableError extends WorkspaceRequestError {
  constructor(message = "Your demo session could not be found. Reload the page to start a new one.") {
    super("demo-session-missing", 401, message);
    this.name = "WorkspaceUnavailableError";
  }
}

/** A service-role context for a named workspace. Never used on the demo service, which holds no service-role key. */
export function serviceWorkspace(mode: Exclude<WorkspaceMode, "demo">, workspaceId: string, client?: SupabaseClient): WorkspaceContext {
  if (!isUuid(workspaceId)) {
    throw new Error("A workspace context needs a workspace UUID.");
  }
  return { mode, workspaceId, client: client ?? getSupabaseAdminClient() };
}

export function ownerWorkspace(client?: SupabaseClient): WorkspaceContext {
  return serviceWorkspace("owner", OWNER_WORKSPACE_ID, client);
}

export interface DemoClientConfig {
  url: string;
  publishableKey: string;
}

export function demoClientConfig(env: Record<string, string | undefined> = process.env): DemoClientConfig {
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !publishableKey) {
    throw new Error("The public demo needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY.");
  }
  return { url, publishableKey };
}

/**
 * A visitor-session client for a route handler. The proxy already verified and refreshed the session and copied the
 * refreshed cookies onto the request, so the handler only reads them.
 */
export function createDemoRequestClient(request: Request, config: DemoClientConfig = demoClientConfig()): SupabaseClient {
  const cookies = parseCookieHeader(request.headers.get("cookie") ?? "").map(({ name, value }) => ({ name, value: value ?? "" }));
  return createServerClient(config.url, config.publishableKey, {
    cookies: {
      getAll: () => cookies,
      setAll: () => {
        // Session refresh is the proxy's job; a route handler never writes auth cookies.
      },
    },
  }) as unknown as SupabaseClient;
}

export interface ResolveWorkspaceOptions {
  env?: Record<string, string | undefined>;
  ownerClient?: SupabaseClient;
  demoClient?: (request: Request) => SupabaseClient;
}

/**
 * The workspace a request acts in. On the owner service it is always the owner workspace. On the demo service it is
 * the one the proxy resolved from the visitor's session; with no proxy header the request fails closed. A workspace
 * named in a body, query string or any other header is never read.
 */
export function resolveWorkspaceContext(request: Request, options: ResolveWorkspaceOptions = {}): WorkspaceContext {
  if (!isPublicDemo(options.env)) {
    return ownerWorkspace(options.ownerClient);
  }
  const workspaceId = request.headers.get(WORKSPACE_ID_HEADER);
  if (!isUuid(workspaceId)) {
    throw new WorkspaceUnavailableError();
  }
  const client = options.demoClient ? options.demoClient(request) : createDemoRequestClient(request, demoClientConfig(options.env));
  return { mode: "demo", workspaceId, client };
}

/**
 * A workspace with a narrowed client, for modules that type only the client methods they call (so tests can pass a
 * small fake). It never defaults to the service-role client: a caller always names the workspace.
 */
export interface WorkspaceScope<C> {
  readonly workspaceId: string;
  readonly client: C;
}

export function scopeOf<C>(workspace: WorkspaceContext): WorkspaceScope<C> {
  return { workspaceId: workspace.workspaceId, client: workspace.client as unknown as C };
}
