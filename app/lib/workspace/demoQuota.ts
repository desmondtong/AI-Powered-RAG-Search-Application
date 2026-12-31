import { WorkspaceRequestError, type WorkspaceContext } from "./context";

/** Model-backed steps a demo visitor is metered on. Extraction calls no model and is free. */
export type DemoQuotaKind = "parse" | "index" | "fit_check" | "interview" | "resume_tailor";

type Env = Record<string, string | undefined>;

/** The demo keeps uploads small; the owner keeps the normal limit. */
export const DEMO_MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

/** Allowance for the multipart envelope around the file when the body size is checked before reading it. */
const MULTIPART_ALLOWANCE_BYTES = 64 * 1024;

const DEFAULTS = { parse: 10, index: 10, fit_check: 15, interview: 3, resume_tailor: 3, dailyCap: 300 } as const;

function readLimit(env: Env, name: string, fallback: number) {
  const raw = env[name];
  if (raw === undefined || raw.trim() === "") return fallback;
  const value = Number(raw);
  return Number.isInteger(value) && value >= 0 ? value : fallback;
}

/** Per-workspace limits and the global daily cap. `DEMO_DAILY_CAP=0` is the kill switch for model spend. */
export function demoQuotaLimits(env: Env = process.env) {
  return {
    parse: readLimit(env, "DEMO_PARSE_LIMIT", DEFAULTS.parse),
    index: readLimit(env, "DEMO_INDEX_LIMIT", DEFAULTS.index),
    fit_check: readLimit(env, "DEMO_FIT_CHECK_LIMIT", DEFAULTS.fit_check),
    interview: readLimit(env, "DEMO_INTERVIEW_LIMIT", DEFAULTS.interview),
    resume_tailor: readLimit(env, "DEMO_RESUME_TAILOR_LIMIT", DEFAULTS.resume_tailor),
    dailyCap: readLimit(env, "DEMO_DAILY_CAP", DEFAULTS.dailyCap),
  };
}

const KIND_LABEL: Record<DemoQuotaKind | "sources", string> = {
  parse: "parse runs",
  index: "index runs",
  fit_check: "fit checks",
  interview: "interviews",
  resume_tailor: "resume bullet runs",
  sources: "files",
};

export class DemoQuotaError extends WorkspaceRequestError {
  constructor(limit: "workspace" | "global", kind: DemoQuotaKind | "sources") {
    super(
      limit === "global" ? "demo-capacity-reached" : "demo-quota-reached",
      429,
      limit === "global"
        ? "The demo has reached today's capacity. Please try again tomorrow."
        : `This demo workspace has used all of its ${KIND_LABEL[kind]}. ${kind === "sources" ? "Delete a file or come" : "Come"} back after the workspace expires.`,
      { kind },
    );
    this.name = "DemoQuotaError";
  }
}

interface QuotaResult {
  allowed?: boolean;
  limit?: "workspace" | "global";
}

/**
 * Meters one model-backed step before its first model call. Does nothing outside demo mode; in demo mode a refusal
 * throws `DemoQuotaError` (429), and a database failure refuses too rather than letting the call through.
 */
export async function consumeDemoQuota(workspace: WorkspaceContext, kind: DemoQuotaKind, env: Env = process.env): Promise<void> {
  if (workspace.mode !== "demo") return;
  const limits = demoQuotaLimits(env);
  const { data, error } = await workspace.client.rpc("consume_demo_quota", {
    p_kind: kind,
    p_workspace_limit: limits[kind],
    p_global_cap: limits.dailyCap,
  });
  if (error) throw new Error(`Failed to check the demo quota: ${error.message ?? "unknown error"}`);
  const result = (data ?? {}) as QuotaResult;
  if (result.allowed !== true) throw new DemoQuotaError(result.limit === "global" ? "global" : "workspace", kind);
}

/** The step's quota as a callback for services that call it right before the model. Undefined outside demo mode. */
export function demoQuotaGuard(workspace: WorkspaceContext, kind: DemoQuotaKind, env: Env = process.env) {
  return workspace.mode === "demo" ? () => consumeDemoQuota(workspace, kind, env) : undefined;
}

function tooLarge() {
  return new WorkspaceRequestError("file-too-large", 413, "Demo uploads are limited to 2 MB.", { max_bytes: DEMO_MAX_UPLOAD_BYTES });
}

/** Refuses an oversized demo upload from its declared length, before the body is read. */
export function assertDemoUploadLength(request: Request, workspace: WorkspaceContext) {
  if (workspace.mode !== "demo") return;
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > DEMO_MAX_UPLOAD_BYTES + MULTIPART_ALLOWANCE_BYTES) throw tooLarge();
}

/** Refuses an oversized demo file after the form is parsed, for bodies sent without a length. */
export function assertDemoFileSize(file: File, workspace: WorkspaceContext) {
  if (workspace.mode === "demo" && file.size > DEMO_MAX_UPLOAD_BYTES) throw tooLarge();
}

/** The database refuses a demo workspace's sixth live source with this marker (enforce_demo_source_limit). */
export function isDemoSourceLimitMessage(message: string) {
  return message.includes("demo-quota-reached:sources");
}
