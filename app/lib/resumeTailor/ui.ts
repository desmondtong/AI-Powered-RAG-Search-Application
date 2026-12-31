/** What the resume bullets section computes and sends, without React, so it can be tested. */
import { TAILORING } from "../experience/workspace/copy";
import type { JdFitRequirement, JdFitResponse } from "../jdFit/contracts";
import { TailorResponseSchema, buildTailorRequest, type LeftOutReason, type ReadyBullet, type TailorResponse } from "./contracts";

export const RESUME_TAILOR_ENDPOINT = "/api/resume-tailor";

export type TailorResult = { ok: true; value: TailorResponse } | { ok: false; message: string; retryable: boolean };

let availability: Promise<boolean> | null = null;

/** Whether this deployment offers bullets. Asked once per page load; a failed question is asked again next time. */
export function tailoringAvailable(): Promise<boolean> {
  availability ??= fetch(RESUME_TAILOR_ENDPOINT, { cache: "no-store" })
    .then(async (response) => {
      if (!response.ok) throw new Error("unavailable");
      return ((await response.json()) as { enabled?: unknown }).enabled === true;
    })
    .catch(() => {
      availability = null;
      return false;
    });
  return availability;
}

/** A report without a Strong or Partial requirement gives nothing to write from. */
export function canTailor(report: Pick<JdFitResponse, "assessments">): boolean {
  return report.assessments.some(({ fit }) => fit === "strong" || fit === "partial");
}

export function interpretTailorResponse(status: number, body: unknown): TailorResult {
  if (status >= 200 && status < 300) {
    const parsed = TailorResponseSchema.safeParse(body);
    return parsed.success ? { ok: true, value: parsed.data } : { ok: false, message: "The bullets came back in a form this page cannot read.", retryable: true };
  }
  const error = (body as { error?: { message?: unknown; retryable?: unknown } } | null)?.error;
  const message = typeof error?.message === "string" && error.message ? error.message : "The server could not answer just now.";
  return { ok: false, message, retryable: typeof error?.retryable === "boolean" ? error.retryable : status >= 500 };
}

/** One request. Rejects only when it was cancelled; a lost connection comes back as a retryable failure. */
export async function requestTailoring(report: JdFitResponse, signal: AbortSignal): Promise<TailorResult> {
  try {
    const response = await fetch(RESUME_TAILOR_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(buildTailorRequest(report)),
      signal,
    });
    const body: unknown = await response.json().catch(() => null);
    signal.throwIfAborted();
    return interpretTailorResponse(response.status, body);
  } catch {
    signal.throwIfAborted();
    return { ok: false, message: "Could not reach the server. Check your connection.", retryable: true };
  }
}

export interface BulletGroup {
  key: string;
  title: string;
  bullets: ReadyBullet[];
}

/** By experience, in the order the bullets came. One job described in two files, such as a CV and interview notes, is one group. */
export function groupBullets(bullets: readonly ReadyBullet[]): BulletGroup[] {
  const groups = new Map<string, BulletGroup>();
  for (const bullet of bullets) {
    const { revision_id, logical_experience_id } = bullet.citations[0];
    const key = bullet.experience_title ?? `${revision_id}|${logical_experience_id}`;
    const group = groups.get(key) ?? { key, title: bullet.experience_title ?? TAILORING.untitled, bullets: [] };
    group.bullets.push(bullet);
    groups.set(key, group);
  }
  return [...groups.values()];
}

/** Ready bullets only, as plain text under their experience title. */
export function allBulletsText(bullets: readonly ReadyBullet[]): string {
  return groupBullets(bullets)
    .map(({ title, bullets: items }) => [title, ...items.map(({ text }) => `• ${text}`)].join("\n"))
    .join("\n\n");
}

export const LEFT_OUT_TEXT: Record<LeftOutReason, string> = {
  "failed-check": "It broke a rule every bullet must meet.",
  unsupported: "Your files don't say this.",
  inflated: "It says more than your files do.",
  misattributed: "It credits you with something your files describe differently.",
  irrelevant: "It does not help with the requirement it was written for.",
  withdrawn: "The drafting agent took it back after the check.",
  "not-reviewed": "It could not be checked.",
};

/** The requirements by these ids that the report knows, in the report's order. */
export function requirementsById(report: Pick<JdFitResponse, "requirements">, ids: readonly string[]): JdFitRequirement[] {
  return report.requirements.filter(({ requirement_id }) => ids.includes(requirement_id));
}

/** The one sentence read out when a run ends. */
export function tailoringAnnouncement({ status, bullets, left_out }: TailorResponse): string {
  if (status === "nothing_to_tailor") return TAILORING.nothing;
  const ready = bullets.length === 0 ? TAILORING.noneReady : `${bullets.length} resume ${bullets.length === 1 ? "bullet" : "bullets"} ready.`;
  return left_out.length > 0 ? `${ready} ${left_out.length} left out.` : ready;
}
