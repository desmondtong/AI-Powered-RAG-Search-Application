import {
  JD_FIT_FIT_LABELS,
  JdFitErrorResponseSchema,
  JdFitResponseSchema,
  type JdFitAssessment,
  type JdFitCitation,
  type JdFitFitLabel,
  type JdFitGap,
  type JdFitRequirement,
  type JdFitResponse,
} from "./contracts";

export const JD_FIT_ENDPOINT = "/api/jd-fit";

/** Report order for fit groups and tiles. */
export const FIT_GROUP_ORDER: readonly JdFitFitLabel[] = ["strong", "partial", "weak", "missing"];

/**
 * Categorical fit labels only: no numeric score or percentage is ever shown. Classes use the Porcelain & Cobalt
 * fit tokens, so light and dark themes are a token swap.
 */
export const FIT_LABEL_DISPLAY: Record<JdFitFitLabel, { text: string; className: string }> = {
  strong: { text: "Strong", className: "bg-fit-strong-wash text-fit-strong" },
  partial: { text: "Partial", className: "bg-fit-partial-wash text-fit-partial" },
  weak: { text: "Weak", className: "bg-fit-weak-wash text-fit-weak" },
  missing: { text: "Not in your files yet", className: "border border-fit-none-border text-fit-none" },
};

export interface FitGroup {
  fit: JdFitFitLabel;
  items: Array<{ assessment: JdFitAssessment; requirement: JdFitRequirement | undefined }>;
}

/** Assessments grouped Strong, Partial, Weak, Missing, keeping report order inside each group. Empty groups are kept. */
export function groupAssessmentsByFit(report: Pick<JdFitResponse, "assessments" | "requirements">): FitGroup[] {
  const requirements = new Map(report.requirements.map((requirement) => [requirement.requirement_id, requirement]));
  return FIT_GROUP_ORDER.map((fit) => ({
    fit,
    items: report.assessments
      .filter((assessment) => assessment.fit === fit)
      .map((assessment) => ({ assessment, requirement: requirements.get(assessment.requirement_id) })),
  }));
}

/** "contribution" → "Contribution": kinds are single schema words, shown title-cased (JD-fit stays isolated from ingestion UI). */
function kindLabel(kind: string) {
  const words = kind.replace(/[-_]+/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/**
 * "file name · experience title · evidence kinds". A null title reads "General experience" for general experience
 * and is left out for a project; an empty kinds list is left out.
 */
export function citationCaption(
  citation: Pick<JdFitCitation, "source_file_name" | "experience_title" | "experience_type" | "evidence_kinds">,
): string {
  const title = citation.experience_title ?? (citation.experience_type === "general-experience" ? "General experience" : null);
  const kinds = citation.evidence_kinds.length > 0 ? citation.evidence_kinds.map(kindLabel).join(", ") : null;
  return [citation.source_file_name || "Experience file", title, kinds].filter(Boolean).join(" · ");
}

/**
 * The file page for the cited source, with the cited span and revision: `/experience/<id>?cite=<block>:<start>:<end>&rev=<rev>`.
 * With a stored check, it also carries `check=<id>&req=<requirement id>` so the file page can say what the passage was
 * cited for and link back to the report. No JD or requirement text goes into the URL (design D3).
 */
export function citationHref(
  citation: Pick<JdFitCitation, "source_id" | "source_span" | "revision_id">,
  from?: { checkId: string; requirementId: string } | null,
): string {
  const { block_id, start, end } = citation.source_span;
  const back = from ? `&check=${encodeURIComponent(from.checkId)}&req=${encodeURIComponent(from.requirementId)}` : "";
  return `/experience/${encodeURIComponent(citation.source_id)}?cite=${encodeURIComponent(block_id)}:${start}:${end}&rev=${encodeURIComponent(citation.revision_id)}${back}`;
}

/** "N requirements · M files searched · T s". Files are left out when the indexed count is unknown. */
export function reportHeaderLine(requirementCount: number, filesSearched: number | null, elapsedMs: number | null): string {
  const parts = [`${requirementCount} ${requirementCount === 1 ? "requirement" : "requirements"}`];
  if (filesSearched !== null) parts.push(`${filesSearched} ${filesSearched === 1 ? "file" : "files"} searched`);
  if (elapsedMs !== null && Number.isFinite(elapsedMs)) parts.push(`${(elapsedMs / 1000).toFixed(1)} s`);
  return parts.join(" · ");
}

export type JdFitViewState =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "report"; report: JdFitResponse }
  | { kind: "error"; code: string; message: string; retryable: boolean };

/** The request body the Search page sends: JD text only, never a source selection. */
export function buildJdFitRequestBody(jdText: string) {
  return JSON.stringify({ jdText });
}

/** Turns an HTTP status and parsed body into what the panel renders. */
export function interpretJdFitResponse(status: number, body: unknown): JdFitViewState {
  if (status >= 200 && status < 300) {
    const parsed = JdFitResponseSchema.safeParse(body);
    if (parsed.success) {
      return { kind: "report", report: parsed.data };
    }
    return { kind: "error", code: "invalid-response", message: "The fit report could not be read. Try again.", retryable: true };
  }
  const error = JdFitErrorResponseSchema.safeParse(body);
  if (error.success) {
    return { kind: "error", ...error.data.error };
  }
  return {
    kind: "error",
    code: "request-failed",
    message: "The fit check could not finish. Try again in a moment.",
    retryable: status >= 500,
  };
}

export function networkErrorState(): JdFitViewState {
  return { kind: "error", code: "network-error", message: "Could not reach the server. Check your connection and try again.", retryable: true };
}

export function countByFit(report: JdFitResponse) {
  const counts = Object.fromEntries(JD_FIT_FIT_LABELS.map((label) => [label, 0])) as Record<JdFitFitLabel, number>;
  for (const assessment of report.assessments) {
    counts[assessment.fit] += 1;
  }
  return counts;
}

/** The groups a report filter shows: every group when no legend button is pressed, otherwise only the pressed fit's group. */
export function filterGroups(groups: readonly FitGroup[], fit: JdFitFitLabel | null): FitGroup[] {
  return fit === null ? [...groups] : groups.filter((group) => group.fit === fit);
}

/** The status line read out when a legend button is pressed or released. `count` is the number of requirements shown. */
export function filterAnnouncement(fit: JdFitFitLabel | null, count: number): string {
  const noun = count === 1 ? "requirement" : "requirements";
  if (fit === null) return `Showing all ${count} ${noun}.`;
  const label = FIT_LABEL_DISPLAY[fit].text;
  return count === 0 ? `No requirements are ${label}.` : `Showing ${count} ${label} ${noun}.`;
}

/** "Covered" means strong or partial: the files say it, fully or in part. */
const COVERED: ReadonlySet<JdFitFitLabel> = new Set(["strong", "partial"]);

export type FitCounts = Record<JdFitFitLabel, number>;

function emptyCounts(): FitCounts {
  return Object.fromEntries(JD_FIT_FIT_LABELS.map((label) => [label, 0])) as FitCounts;
}

/** Fit counts split by importance, for the two rows of the requirement bar. */
export function requirementBreakdown(report: Pick<JdFitResponse, "assessments" | "requirements">): { required: FitCounts; preferred: FitCounts } {
  const importance = new Map(report.requirements.map((requirement) => [requirement.requirement_id, requirement.importance]));
  const breakdown = { required: emptyCounts(), preferred: emptyCounts() };
  for (const assessment of report.assessments) {
    breakdown[importance.get(assessment.requirement_id) === "preferred" ? "preferred" : "required"][assessment.fit] += 1;
  }
  return breakdown;
}

/**
 * The report's opening sentence, computed rather than generated: "Covers 5 of 7 required and 2 of 4 preferred
 * requirements. Biggest gap: Kubernetes in production." The gap is the first required weak or missing requirement.
 */
export function verdictSentence(report: Pick<JdFitResponse, "assessments" | "requirements" | "gaps">): string {
  const { required, preferred } = requirementBreakdown(report);
  const covered = (counts: FitCounts) => JD_FIT_FIT_LABELS.filter((fit) => COVERED.has(fit)).reduce((sum, fit) => sum + counts[fit], 0);
  const total = (counts: FitCounts) => JD_FIT_FIT_LABELS.reduce((sum, fit) => sum + counts[fit], 0);
  const parts: string[] = [];
  if (total(required) > 0) parts.push(`${covered(required)} of ${total(required)} required`);
  if (total(preferred) > 0) parts.push(`${covered(preferred)} of ${total(preferred)} preferred`);
  const head = parts.length > 0 ? `Covers ${parts.join(" and ")} requirements.` : "No requirements were found in this job description.";
  const gap = report.gaps.find((entry) => entry.importance === "required");
  return gap ? `${head} Biggest gap: ${trimSentence(gap.text)}.` : head;
}

function trimSentence(text: string) {
  return text.trim().replace(/[.!?\s]+$/, "");
}

/** Gaps in reading order: required first, then preferred, each keeping report order. */
export function orderedGaps(gaps: readonly JdFitGap[]): JdFitGap[] {
  return [...gaps.filter((gap) => gap.importance === "required"), ...gaps.filter((gap) => gap.importance === "preferred")];
}

/** An honest next step for a gap: the files are what is checked, so the fix is in the files. */
export function gapNextStep(gap: Pick<JdFitGap, "fit">): string {
  return gap.fit === "weak"
    ? "Your files mention this only in passing. If you have done more, add what you did and the result to the experience file, then upload it again, review, approve and index it."
    : "Nothing in your indexed files says this. If you have done it, describe it in an experience file, then upload, review, approve and index it.";
}

/** Whether the JD in the box differs from the one the report was made for. */
export function isReportStale(currentJd: string, reportJd: string | null | undefined): boolean {
  return reportJd !== null && reportJd !== undefined && currentJd.trim() !== reportJd.trim();
}
