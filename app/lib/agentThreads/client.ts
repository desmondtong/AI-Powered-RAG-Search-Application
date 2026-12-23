import type { WorkspaceScope } from "../workspace";

/** The one method of the Supabase client that saved conversations use, so tests can pass a small fake. */
export interface AgentThreadClient {
  rpc(name: string, args: Record<string, unknown>): PromiseLike<{ data: unknown; error: { message?: string } | null }>;
}

export type AgentThreadScope = WorkspaceScope<AgentThreadClient>;

/**
 * - `not-found`: unknown, expired, deleted or in another workspace; these are never told apart.
 * - `question-changed`: the reply names a question that is no longer waiting, or another reply to it came first.
 * - `cannot-continue`: saved by another format version, or the saved state fails its check.
 * - `limit`: too many conversations in the workspace.
 * - `lease-lost`: the turn took longer than its lease; another request may continue it.
 */
export type AgentThreadErrorCode =
  | "not-found" | "question-changed" | "cannot-continue" | "limit" | "lease-lost" | "too-large" | "database";

export class AgentThreadError extends Error {
  readonly code: AgentThreadErrorCode;

  constructor(code: AgentThreadErrorCode, message: string) {
    super(message);
    this.name = "AgentThreadError";
    this.code = code;
  }
}

const MARKERS: [string, AgentThreadErrorCode][] = [
  ["agent-lease-lost", "lease-lost"],
  ["agent-checkpoint-superseded", "lease-lost"],
  ["agent-thread-too-large", "too-large"],
  ["agent-thread-limit", "limit"],
];

/** The data of a database call, or an `AgentThreadError` that names the refusal. */
export async function unwrap<T>(call: PromiseLike<{ data: unknown; error: { message?: string } | null }>): Promise<T> {
  const { data, error } = await call;
  if (error) {
    const message = error.message ?? "unknown error";
    const code = MARKERS.find(([marker]) => message.includes(marker))?.[1] ?? "database";
    throw new AgentThreadError(code, `Saved conversation call failed: ${message}`);
  }
  return data as T;
}
