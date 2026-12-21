/**
 * The owner's Demo activity page data (add-demo-analytics, design D9): range parsing, the page's settings and one
 * owner-only RPC, `read_demo_activity`, read with the service role. Never used on the demo service.
 */

export const ACTIVITY_RANGES = [7, 30, 90] as const;
export type ActivityRange = (typeof ACTIVITY_RANGES)[number];
export const DEFAULT_ACTIVITY_RANGE: ActivityRange = 30;

/** `?days=` as one of 7, 30 or 90; anything else is the default, 30. */
export function parseActivityRange(value: string | string[] | undefined): ActivityRange {
  const raw = Array.isArray(value) ? value[0] : value;
  const days = Number(raw);
  return (ACTIVITY_RANGES as readonly number[]).includes(days) ? (days as ActivityRange) : DEFAULT_ACTIVITY_RANGE;
}

type Env = Record<string, string | undefined>;

const DEFAULT_DAILY_CAP = 300;
const DEFAULT_STORAGE_LIMIT_BYTES = 1024 ** 3;

function positiveInteger(raw: string | undefined, fallback: number) {
  if (raw === undefined || raw.trim() === "") return fallback;
  const value = Number(raw);
  return Number.isSafeInteger(value) && value >= 0 ? value : fallback;
}

/** The daily model-call cap and the plan's storage limit the health figures compare against. */
export function activitySettings(env: Env = process.env) {
  return {
    dailyCap: positiveInteger(env.DEMO_DAILY_CAP, DEFAULT_DAILY_CAP),
    storageLimitBytes: positiveInteger(env.DEMO_STORAGE_LIMIT_BYTES, DEFAULT_STORAGE_LIMIT_BYTES),
  };
}

export type FurthestStep = "opened" | "fit_check" | "uploaded" | "parsed" | "indexed" | "fit_check_after_index";

export interface ActivityTotals {
  visitors: number;
  fit_check_visitors: number;
  own_file_visitors: number;
  signin_refusals: number;
}

export interface ActivitySource {
  source: string;
  visitors: number;
  fit_check_visitors: number;
  own_file_visitors: number;
  latest_visit: string;
}

export interface ActivityFunnel {
  opened: number;
  fit_check: number;
  uploaded: number;
  indexed: number;
  fit_check_after_index: number;
}

export interface ActivityHealth {
  signin_refusals: number;
  quota_refusals: number;
  cap_refusals: number;
  errors: number;
  model_calls_today: number;
  daily_cap: number;
  storage_used_bytes: number;
  storage_limit_bytes: number;
}

export interface ActivityVisit {
  created_at: string;
  source: string;
  device: string;
  os: string;
  browser: string;
  country: string;
  network: string;
  furthest_step: FurthestStep;
  is_test: boolean;
}

export interface DemoActivity {
  days: number;
  totals: ActivityTotals;
  sources: ActivitySource[];
  funnel: ActivityFunnel;
  health: ActivityHealth;
  latest: ActivityVisit[];
}

interface RpcClient {
  rpc(fn: string, args: Record<string, unknown>): PromiseLike<{ data: unknown; error: { message?: string } | null }>;
}

export async function readDemoActivity(client: RpcClient, days: ActivityRange, env: Env = process.env): Promise<DemoActivity> {
  const settings = activitySettings(env);
  const { data, error } = await client.rpc("read_demo_activity", {
    p_days: days,
    p_daily_cap: settings.dailyCap,
    p_storage_limit_bytes: settings.storageLimitBytes,
  });
  if (error || !data) throw new Error(`Failed to read demo activity: ${error?.message ?? "no data returned"}`);
  return data as DemoActivity;
}

/** A share of `whole` as a whole percentage, 0 when there is nothing to divide by. */
export function percentOf(part: number, whole: number) {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}

export function formatBytes(bytes: number) {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(bytes % 1024 ** 3 === 0 ? 0 : 2)} GB`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

const TIME = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", dateStyle: "medium", timeStyle: "short" });

export function formatVisitTime(iso: string) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : `${TIME.format(date)} UTC`;
}
