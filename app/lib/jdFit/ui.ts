import {
  JD_FIT_FIT_LABELS,
  JdFitErrorResponseSchema,
  JdFitResponseSchema,
  type JdFitAssessment,
  type JdFitCitation,
  type JdFitFitLabel,
  type JdFitGap,
  type JdFitInvestigationStep,
  type JdFitRequirement,
  type JdFitResponse,
} from "./contracts";

export const JD_FIT_ENDPOINT = "/api/jd-fit";

/** Report order for fit groups and tiles. */
export const FIT_GROUP_ORDER: readonly JdFitFitLabel[] = ["strong", "partial", "weak", "missing"];

/**
 * Categorical fit labels only: no numeric score or percentage is ever shown. The badges form a ramp whose strength
 * falls from Strong to "Not in your files yet": solid green, green wash, slate wash, dashed outline. Cobalt stays the
 * evidence colour and amber the review "needs you" colour; neither is used here (F9, F10). `definition` is the one line
 * under each legend button (F24).
 */
export const FIT_LABEL_DISPLAY: Record<JdFitFitLabel, { text: string; className: string; definition: string }> = {
  strong: { text: "Strong", className: "bg-fit-strong text-on-fit-strong", definition: "Your files show this directly, with detail." },
  partial: { text: "Partial", className: "bg-fit-partial-wash text-fit-partial", definition: "Your files show some of it, or something close." },
  weak: { text: "Weak", className: "border border-fit-weak-border bg-fit-weak-wash text-fit-weak", definition: "Mentioned only in passing, without detail." },
  missing: {
    text: "Not in your files yet",
    className: "border border-dashed border-fit-none-border text-fit-none",
    definition: "Nothing in your indexed files says this.",
  },
};

/** Importance as the report shows it (F14); the API keeps `required` and `preferred`. */
export const IMPORTANCE_DISPLAY = {
  required: { one: "Must-have", many: "must-haves" },
  preferred: { one: "Nice-to-have", many: "nice-to-haves" },
} as const;

export function importanceLabel(importance: "required" | "preferred" | undefined): string {
  return IMPORTANCE_DISPLAY[importance === "preferred" ? "preferred" : "required"].one;
}

/** The Gaps section stands on its own only when most requirements are gaps (F22); otherwise the groups already show them. */
export function showGapsSection(report: Pick<JdFitResponse, "gaps" | "requirements">): boolean {
  return report.gaps.length > report.requirements.length / 2;
}

/** Fit Check's soft minimum (F7): below this many characters the box probably holds a title, not a description. */
export const SHORT_JD_CHARACTERS = 150;

/** Length with whitespace runs collapsed and the ends trimmed, so pasted line breaks do not count. */
export function jdLength(text: string): number {
  return text.replace(/\s+/g, " ").trim().length;
}

export function isShortJd(text: string): boolean {
  const length = jdLength(text);
  return length > 0 && length < SHORT_JD_CHARACTERS;
}

/**
 * The line under the JD box (F6): what Fit Check searches. Plain counts in, so this module imports nothing from the
 * experience workspace. Null when the file list did not load; `waiting` is null when every live file is indexed.
 */
export function searchScope(counts: { indexed: number; waiting: number } | null): { searches: string; waiting: string | null } | null {
  if (!counts) return null;
  const indexed = Math.max(0, counts.indexed);
  const waiting = Math.max(0, counts.waiting);
  return {
    searches: `Searches ${indexed} indexed ${indexed === 1 ? "file" : "files"}`,
    waiting: waiting > 0 ? `${waiting} not indexed yet` : null,
  };
}

const MODEL_FAILURE = "The model's answer could not be used this time. Try again.";

/**
 * The shown cause for a failed check (F30), by error code. Codes the table does not name keep the server's message.
 * The panel adds "Your job description is still here." under every one.
 */
export function failureMessage(code: string, fallback: string): string {
  if (code === "jd-too-long") return `${trimSentence(fallback)}. Shorten it and try again.`;
  if (code === "too-many-requirements") return fallback;
  if (code === "no-requirements") return "No job requirements were found in this text. Paste the full job description, including its requirements.";
  if (code === "deadline-exceeded") return "The check took longer than its time limit. Try again; a shorter job description finishes faster.";
  if (code.startsWith("model-")) return MODEL_FAILURE;
  if (code === "retrieval-failed") return "Your indexed files could not be searched just now. Try again in a moment.";
  if (code === "network-error") return "Could not reach the server. Check your connection and try again.";
  return fallback;
}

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

/** "file name · experience title". A null title reads "General experience" for general experience and is left out for a project (F23). */
export function citationCaption(citation: Pick<JdFitCitation, "source_file_name" | "experience_title" | "experience_type">): string {
  const title = citation.experience_title ?? (citation.experience_type === "general-experience" ? "General experience" : null);
  return [citation.source_file_name || "Experience file", title].filter(Boolean).join(" · ");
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

export interface InvestigationTrail {
  /** What was looked up, in order, in plain language. */
  steps: string[];
  /** Whether the rating changed or was confirmed. */
  conclusion: string;
}

const counted = (count: number, one: string, many: string) => (count === 0 ? "nothing found" : `${count} ${count === 1 ? one : many} found`);

function investigationStepText({ tool, detail, result_count: count }: JdFitInvestigationStep): string {
  switch (tool) {
    case "search_evidence":
      return `Searched for “${detail ?? ""}”: ${counted(count, "passage", "passages")}.`;
    case "read_experience":
      return `Read ${detail ? `“${detail}”` : "an experience"}: ${counted(count, "passage", "passages")}.`;
    case "list_experiences":
      return `Listed your experiences: ${counted(count, "experience", "experiences")}.`;
    case "compute_years":
      return `Added up your years of “${detail ?? ""}”: ${counted(count, "experience", "experiences")}.`;
  }
}

/** What "Double-checked" shows for a requirement, or null when it was not investigated or the investigation did not finish. */
export function investigationTrail(report: Pick<JdFitResponse, "investigations">, requirementId: string): InvestigationTrail | null {
  const entry = report.investigations.find((investigation) => investigation.requirement_id === requirementId);
  if (!entry || entry.outcome !== "accepted") return null;
  const from = FIT_LABEL_DISPLAY[entry.first_fit].text;
  const to = FIT_LABEL_DISPLAY[entry.final_fit].text;
  return {
    steps: entry.steps.length > 0 ? entry.steps.map(investigationStepText) : ["Read the passages already found again."],
    conclusion: entry.first_fit === entry.final_fit ? `The rating was confirmed: ${to}.` : `The rating changed from ${from} to ${to}.`,
  };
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

function total(counts: FitCounts) {
  return JD_FIT_FIT_LABELS.reduce((sum, fit) => sum + counts[fit], 0);
}

/** "Fully covers 2 and partly covers 1 of 4 must-haves." Zero terms are dropped (F32). */
function coverageSentence(counts: FitCounts, importance: "required" | "preferred"): string | null {
  const all = total(counts);
  if (all === 0) return null;
  const terms = [counts.strong > 0 ? `fully covers ${counts.strong}` : null, counts.partial > 0 ? `partly covers ${counts.partial}` : null].filter(Boolean);
  const head = terms.length === 0 ? "Covers none" : terms.join(" and ");
  const noun = all === 1 ? IMPORTANCE_DISPLAY[importance].one.toLowerCase() : IMPORTANCE_DISPLAY[importance].many;
  return `${head.charAt(0).toUpperCase()}${head.slice(1)} of ${all} ${noun}.`;
}

/**
 * The report's opening sentences, computed rather than generated: full and partial coverage of the must-haves and then
 * the nice-to-haves, then "Biggest gap: …", the first must-have that is weak or missing.
 */
export function verdictSentence(report: Pick<JdFitResponse, "assessments" | "requirements" | "gaps">): string {
  const { required, preferred } = requirementBreakdown(report);
  const parts = [coverageSentence(required, "required"), coverageSentence(preferred, "preferred")].filter(Boolean);
  const head = parts.length > 0 ? parts.join(" ") : "No requirements were found in this job description.";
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

/** Whether the JD in the box differs from the one the report was made for. An empty box is not a new JD (F21). */
export function isReportStale(currentJd: string, reportJd: string | null | undefined): boolean {
  return reportJd !== null && reportJd !== undefined && currentJd.trim() !== "" && currentJd.trim() !== reportJd.trim();
}

/** The typical stages of an evaluation, advanced on elapsed time; they describe a usual run, not server progress (F11). */
export const EVALUATION_STAGES = ["Reading the job description", "Searching your files", "Comparing requirements"] as const;

export function evaluationStage(elapsedMs: number): number {
  return elapsedMs < 4000 ? 0 : elapsedMs < 12000 ? 1 : 2;
}

/** The report as plain text for "Copy summary" (F30): verdict, each requirement with its fit and one quote, then gaps. */
export function reportSummaryText(report: JdFitResponse, title?: string | null): string {
  const lines: string[] = [];
  if (title) lines.push(`Fit report: ${title}`, "");
  lines.push(verdictSentence(report), "");
  for (const group of groupAssessmentsByFit(report)) {
    if (group.items.length === 0) continue;
    lines.push(`${FIT_LABEL_DISPLAY[group.fit].text} (${group.items.length})`);
    for (const { assessment, requirement } of group.items) {
      lines.push(`- ${requirement?.text ?? assessment.requirement_id} (${importanceLabel(requirement?.importance)})`);
      const quote = assessment.citations[0];
      if (quote) lines.push(`  "${quote.quote.trim()}" (${citationCaption(quote)})`);
    }
    lines.push("");
  }
  const gaps = orderedGaps(report.gaps);
  if (gaps.length > 0) {
    lines.push(`Gaps (${gaps.length})`);
    for (const gap of gaps) lines.push(`- ${gap.text} (${importanceLabel(gap.importance)}, ${FIT_LABEL_DISPLAY[gap.fit].text})`);
  }
  return lines.join("\n").trimEnd();
}

/** A requirement an interview can be about, and whether the choice starts with it selected. */
export interface InterviewChoice {
  requirement: JdFitRequirement;
  fit: "partial" | "weak" | "missing";
  selected: boolean;
}

/**
 * The partial, weak and missing requirements, must-haves first and in job description order within each. Weak and
 * missing ones start selected, up to `max`. Null when interviews are off (`max` null) or nothing is missing.
 */
export function interviewChoices(report: Pick<JdFitResponse, "assessments" | "requirements">, max: number | null): InterviewChoice[] | null {
  if (max === null) return null;
  const fits = new Map(report.assessments.map((assessment) => [assessment.requirement_id, assessment.fit]));
  const gaps = report.requirements.flatMap((requirement) => {
    const fit = fits.get(requirement.requirement_id);
    return fit && fit !== "strong" ? [{ requirement, fit }] : [];
  });
  if (gaps.length === 0) return null;
  let left = max;
  return [...gaps.filter((gap) => gap.requirement.importance === "required"), ...gaps.filter((gap) => gap.requirement.importance !== "required")].map((gap) => ({
    ...gap,
    selected: gap.fit !== "partial" && left-- > 0,
  }));
}

/** The start request: only what the interview needs, never the report, a citation or the job description. */
export function interviewStartRequest(callerRef: string, jobTitle: string, chosen: readonly InterviewChoice[]) {
  return {
    caller_ref: callerRef,
    job_title: jobTitle,
    requirements: chosen.map(({ requirement: { requirement_id, text, importance, category, key_terms, years }, fit }) => ({
      requirement_id,
      text,
      importance,
      category,
      key_terms,
      years,
      label: fit,
    })),
  };
}
