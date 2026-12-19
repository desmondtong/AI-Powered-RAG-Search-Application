/** Fixed workspace rows created by the workspace-isolation migration. */
export const OWNER_WORKSPACE_ID = "00000000-0000-0000-0000-000000000001";
export const TEMPLATE_WORKSPACE_ID = "00000000-0000-0000-0000-000000000002";

/**
 * Request headers `proxy.ts` sets for demo-mode requests after deleting any incoming copies. Route handlers read the
 * workspace from them; nothing else in a request may name a workspace.
 */
export const WORKSPACE_ID_HEADER = "x-jd-fit-workspace-id";
export const WORKSPACE_EXPIRES_AT_HEADER = "x-jd-fit-workspace-expires-at";
export const WORKSPACE_HEADERS = [WORKSPACE_ID_HEADER, WORKSPACE_EXPIRES_AT_HEADER] as const;

/** One-time cookie set when an expired demo workspace was replaced, so the page can say so once. */
export const DEMO_RENEWED_COOKIE = "jd-fit-demo-renewed";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

/** `PUBLIC_DEMO=true` turns a service into the public demo; anything else is the owner service. */
export function isPublicDemo(env: Record<string, string | undefined> = process.env): boolean {
  return env.PUBLIC_DEMO === "true";
}
