import { TailorResponseSchema, type TailorResponse } from "../resumeTailor/contracts";
import { JdFitResponseSchema, type JdFitResponse } from "./contracts";

/**
 * The last few fit checks, kept in this browser only (design D3). Newest first, capped at 10. Every read validates,
 * and every write is quota-safe: on a storage error the oldest entries are dropped and the write is tried once more,
 * then given up silently.
 */
export const RECENT_CHECKS_KEY = "jdfit.recentChecks.v1";
export const RECENT_CHECKS_MAX = 10;

export interface RecentCheck {
  id: string;
  createdAt: string;
  title: string;
  jdText: string;
  report: JdFitResponse;
  filesSearched?: number | null;
  elapsedMs?: number | null;
  /** Interviews started from this check, so that a finished one can find its job description again. */
  interviewIds?: string[];
  /** The latest resume bullets drafted from this report. */
  tailoring?: TailorResponse;
}

/** The part of `Storage` the store uses, so tests can pass a fake. */
export type CheckStorage = Pick<Storage, "getItem" | "setItem">;

/** A short title from the JD: its first non-empty line, cut at 80 characters. */
export function checkTitle(jdText: string): string {
  const line = jdText.split(/\r?\n/).map((entry) => entry.trim()).find(Boolean) ?? "Job description";
  return line.length <= 80 ? line : `${line.slice(0, 79).trimEnd()}…`;
}

/** The stored entry with its report parsed, so fields added since it was stored get their defaults; null if invalid. */
function parseCheck(value: unknown): RecentCheck | null {
  if (!value || typeof value !== "object") return null;
  const entry = value as Record<string, unknown>;
  if (typeof entry.id !== "string" || typeof entry.createdAt !== "string" || typeof entry.title !== "string" || typeof entry.jdText !== "string") return null;
  const report = JdFitResponseSchema.safeParse(entry.report);
  if (!report.success) return null;
  // Read apart from the report, so that bullets that cannot be read never cost the report.
  const { tailoring: stored, ...check } = value as RecentCheck;
  const tailoring = TailorResponseSchema.safeParse(stored);
  return { ...check, report: report.data, ...(tailoring.success ? { tailoring: tailoring.data } : {}) };
}

export function readRecentChecks(storage: CheckStorage | null | undefined): RecentCheck[] {
  if (!storage) return [];
  try {
    const parsed: unknown = JSON.parse(storage.getItem(RECENT_CHECKS_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.map(parseCheck).filter((check) => check !== null).slice(0, RECENT_CHECKS_MAX) : [];
  } catch {
    return [];
  }
}

/** Writes the list; on failure drops the oldest half and retries once. Returns what was actually stored. */
export function writeRecentChecks(storage: CheckStorage | null | undefined, checks: readonly RecentCheck[]): RecentCheck[] {
  if (!storage) return [];
  const list = checks.slice(0, RECENT_CHECKS_MAX);
  try {
    storage.setItem(RECENT_CHECKS_KEY, JSON.stringify(list));
    return list;
  } catch {
    const fewer = list.slice(0, Math.max(1, Math.floor(list.length / 2)));
    try {
      storage.setItem(RECENT_CHECKS_KEY, JSON.stringify(fewer));
      return fewer;
    } catch {
      return readRecentChecks(storage);
    }
  }
}

export function addRecentCheck(storage: CheckStorage | null | undefined, check: RecentCheck): RecentCheck[] {
  return writeRecentChecks(storage, [check, ...readRecentChecks(storage).filter((entry) => entry.id !== check.id)]);
}

export function removeRecentCheck(storage: CheckStorage | null | undefined, id: string): RecentCheck[] {
  return writeRecentChecks(storage, readRecentChecks(storage).filter((entry) => entry.id !== id));
}

/** Puts a removed check back at `index` (its old place), for the Undo notice. */
export function restoreRecentCheck(storage: CheckStorage | null | undefined, check: RecentCheck, index: number): RecentCheck[] {
  const list = readRecentChecks(storage).filter((entry) => entry.id !== check.id);
  list.splice(Math.max(0, Math.min(index, list.length)), 0, check);
  return writeRecentChecks(storage, list);
}

export function clearRecentChecks(storage: CheckStorage | null | undefined): RecentCheck[] {
  return writeRecentChecks(storage, []);
}

export function findRecentCheck(storage: CheckStorage | null | undefined, id: string | null | undefined): RecentCheck | null {
  if (!id) return null;
  return readRecentChecks(storage).find((entry) => entry.id === id) ?? null;
}

export function linkInterview(storage: CheckStorage | null | undefined, checkId: string | null, interviewId: string): void {
  const checks = readRecentChecks(storage);
  if (!checks.some((check) => check.id === checkId)) return;
  writeRecentChecks(
    storage,
    checks.map((check) => (check.id === checkId ? { ...check, interviewIds: [...new Set([...interviewIdsOf(check), interviewId])] } : check)),
  );
}

/** Keeps the latest bullets with their report. A check that is no longer stored is left alone. */
export function saveTailoring(storage: CheckStorage | null | undefined, checkId: string | null, tailoring: TailorResponse): RecentCheck[] {
  const checks = readRecentChecks(storage);
  if (!checks.some((check) => check.id === checkId)) return checks;
  return writeRecentChecks(storage, checks.map((check) => (check.id === checkId ? { ...check, tailoring } : check)));
}

export function findCheckOfInterview(storage: CheckStorage | null | undefined, interviewId: string): RecentCheck | null {
  return readRecentChecks(storage).find((check) => interviewIdsOf(check).includes(interviewId)) ?? null;
}

const interviewIdsOf = (check: RecentCheck) => (Array.isArray(check.interviewIds) ? check.interviewIds : []);

/** The browser's localStorage, or null where it is unavailable (private modes, blocked storage, the server). */
export function browserStorage(): CheckStorage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}
