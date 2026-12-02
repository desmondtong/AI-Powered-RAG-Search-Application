import type { ActiveApprovedContentRow, ApprovedExperienceSearchResult } from "../experience/approvedSearch";
import type { JdFitRequirement } from "./contracts";

/**
 * Computed facts (design D4). Years and education requirements are judged against whole approved records rather than
 * the passages search happened to return: years of a term are the merged length of every experience naming it, and
 * education lists every approved education experience. Facts are deterministic, carry the handles of the passages they
 * derive from, and are never citable themselves.
 */

const ONGOING_END = /^(present|current|currently|now|ongoing|to date|today)$/;
const MONTHS: Record<string, number> = {
  jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2, apr: 3, april: 3, may: 4, jun: 5, june: 5,
  jul: 6, july: 6, aug: 7, august: 7, sep: 8, sept: 8, september: 8, oct: 9, october: 9, nov: 10, november: 10,
  dec: 11, december: 11,
};

/** Case-folded, whitespace-collapsed form used for exact term matching. */
export function normalizeTerm(value: string) {
  return value.toLowerCase().replace(/\s+/g, " ").trim();
}

/** Months since year 0 for the first day of the month containing `now`, in UTC. */
export function monthIndexOf(now: number) {
  const date = new Date(now);
  return date.getUTCFullYear() * 12 + date.getUTCMonth();
}

function validYear(year: number) {
  return Number.isInteger(year) && year >= 1900 && year <= 2200;
}

/**
 * Parses one end of a period to a month index. A `year` start is January and a `year` end December; a `quarter` start
 * is its first month and its end its last. An end of "present", "current", "now" or "ongoing" is the evaluation month.
 * Precision `label` or `unknown`, or a value that does not parse, gives null.
 */
export function parsePeriodBound(value: string | null | undefined, precision: string, side: "start" | "end", todayMonth: number): number | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const text = normalizeTerm(value).replace(/,/g, "");
  if (side === "end" && ONGOING_END.test(text)) return todayMonth;
  if (precision === "year") {
    const match = /^(?:fy\s*)?(\d{4})$/.exec(text);
    if (!match || !validYear(Number(match[1]))) return null;
    return Number(match[1]) * 12 + (side === "start" ? 0 : 11);
  }
  if (precision === "month") {
    let year: number;
    let month: number;
    let match: RegExpExecArray | null;
    if ((match = /^(\d{4})[-/.](\d{1,2})$/.exec(text))) [year, month] = [Number(match[1]), Number(match[2]) - 1];
    else if ((match = /^(\d{1,2})[-/.](\d{4})$/.exec(text))) [year, month] = [Number(match[2]), Number(match[1]) - 1];
    else if ((match = /^([a-z]+)\.?\s+(\d{4})$/.exec(text)) && Object.hasOwn(MONTHS, match[1])) [year, month] = [Number(match[2]), MONTHS[match[1]]];
    else return null;
    if (!validYear(year) || month < 0 || month > 11) return null;
    return year * 12 + month;
  }
  if (precision === "quarter") {
    const match = /^q([1-4])\s*[-/ ]?\s*(\d{4})$/.exec(text) ?? /^(\d{4})\s*[-/ ]?\s*q([1-4])$/.exec(text);
    if (!match) return null;
    const [quarter, year] = match[1].length === 4 ? [Number(match[2]), Number(match[1])] : [Number(match[1]), Number(match[2])];
    if (!validYear(year)) return null;
    return year * 12 + (quarter - 1) * 3 + (side === "start" ? 0 : 2);
  }
  return null;
}

/** Inclusive month interval of a period, or null when it is unknown, reversed, or starts after the evaluation month. */
export function periodInterval(period: unknown, todayMonth: number): [number, number] | null {
  if (!period || typeof period !== "object") return null;
  const { start, end, precision } = period as { start?: { value?: unknown }; end?: { value?: unknown }; precision?: unknown };
  if (typeof precision !== "string") return null;
  const from = parsePeriodBound(typeof start?.value === "string" ? start.value : null, precision, "start", todayMonth);
  const to = parsePeriodBound(typeof end?.value === "string" ? end.value : null, precision, "end", todayMonth);
  if (from === null || to === null || from > to || from > todayMonth) return null;
  return [from, Math.min(to, todayMonth)];
}

/** Total months covered by inclusive intervals, counting overlapping months once. */
export function mergedMonths(intervals: ReadonlyArray<[number, number]>) {
  const sorted = [...intervals].sort((left, right) => left[0] - right[0] || left[1] - right[1]);
  let total = 0;
  let current: [number, number] | null = null;
  for (const [start, end] of sorted) {
    if (current && start <= current[1]) {
      current[1] = Math.max(current[1], end);
      continue;
    }
    if (current) total += current[1] - current[0] + 1;
    current = [start, end];
  }
  if (current) total += current[1] - current[0] + 1;
  return total;
}

/** One approved experience a fact draws on, and which of its passages back the fact. */
export interface FactExperience {
  /** Experience key `source|revision|logical experience`, as used by context packing. */
  key: string;
  source_id: string;
  revision_id: string;
  logical_experience_id: string;
  title: string | null;
  organization: string | null;
  /** Evidence items whose skills name the term; null means every passage of the experience backs the fact. */
  evidence_logical_ids: string[] | null;
  /** Used when no evidence item names the term: passages whose text contains it back the fact. */
  text_term: string | null;
  /** Whether the experience's period counted toward the total (years facts only). */
  counted: boolean;
}

export interface YearsFact {
  requirement_id: string;
  kind: "years";
  term: string;
  minimum: number;
  total_years: number;
  counted_experience_count: number;
  unknown_period_count: number;
  experiences: FactExperience[];
}

export interface EducationFact {
  requirement_id: string;
  kind: "education";
  experiences: FactExperience[];
}

export type JdFitFact = YearsFact | EducationFact;

interface ApprovedExperienceRecord {
  logical_id?: unknown;
  type?: unknown;
  title?: { value?: unknown };
  organization?: { value?: unknown };
  period?: unknown;
  technologies?: { value?: unknown };
  evidence_items?: Array<{ logical_id?: unknown; skills?: unknown }>;
}

function stringValue(field: { value?: unknown } | undefined) {
  return typeof field?.value === "string" && field.value.trim() ? field.value : null;
}

function strings(value: unknown) {
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string") : [];
}

function experiencesOf(row: ActiveApprovedContentRow) {
  const approved = row.approved_json as { experiences?: unknown } | null;
  const list = approved && Array.isArray(approved.experiences) ? (approved.experiences as ApprovedExperienceRecord[]) : [];
  return list.filter((experience): experience is ApprovedExperienceRecord & { logical_id: string } => typeof experience?.logical_id === "string" && Boolean(experience.logical_id));
}

function factExperience(row: ActiveApprovedContentRow, experience: ApprovedExperienceRecord & { logical_id: string }) {
  return {
    key: `${row.source_id}|${row.revision_id}|${experience.logical_id}`,
    source_id: row.source_id,
    revision_id: row.revision_id,
    logical_experience_id: experience.logical_id,
    title: stringValue(experience.title),
    organization: stringValue(experience.organization),
  };
}

/** Years of one term across every approved experience whose technologies or evidence skills name it exactly. */
export function computeYearsFact(requirement: JdFitRequirement, records: readonly ActiveApprovedContentRow[], now: number): YearsFact | null {
  if (requirement.category !== "years-of-experience" || !requirement.years) return null;
  const term = normalizeTerm(requirement.years.term);
  if (!term) return null;
  const todayMonth = monthIndexOf(now);
  const experiences: FactExperience[] = [];
  const intervals: Array<[number, number]> = [];
  let unknown = 0;
  for (const row of records) {
    for (const experience of experiencesOf(row)) {
      const items = Array.isArray(experience.evidence_items) ? experience.evidence_items : [];
      const naming = items.filter((item) => strings(item?.skills).some((skill) => normalizeTerm(skill) === term));
      const inTechnologies = strings(experience.technologies?.value).some((technology) => normalizeTerm(technology) === term);
      if (naming.length === 0 && !inTechnologies) continue;
      const interval = periodInterval(experience.period, todayMonth);
      if (interval) intervals.push(interval);
      else unknown += 1;
      const ids = naming.map((item) => item.logical_id).filter((id): id is string => typeof id === "string" && Boolean(id));
      experiences.push({
        ...factExperience(row, experience),
        evidence_logical_ids: ids.length > 0 ? ids : [],
        text_term: ids.length > 0 ? null : requirement.years.term,
        counted: Boolean(interval),
      });
    }
  }
  return {
    requirement_id: requirement.requirement_id,
    kind: "years",
    term: requirement.years.term,
    minimum: requirement.years.minimum,
    total_years: Math.round((mergedMonths(intervals) / 12) * 10) / 10,
    counted_experience_count: intervals.length,
    unknown_period_count: unknown,
    experiences,
  };
}

/** Every approved education experience, with title and organization. */
export function computeEducationFact(requirement: JdFitRequirement, records: readonly ActiveApprovedContentRow[]): EducationFact | null {
  if (requirement.category !== "education") return null;
  const experiences: FactExperience[] = [];
  for (const row of records) {
    for (const experience of experiencesOf(row)) {
      if (experience.type !== "education") continue;
      experiences.push({ ...factExperience(row, experience), evidence_logical_ids: null, text_term: null, counted: true });
    }
  }
  return { requirement_id: requirement.requirement_id, kind: "education", experiences };
}

/** Whether any requirement needs facts, so the approved-content read is skipped otherwise. */
export function needsFacts(requirements: readonly JdFitRequirement[]) {
  return requirements.some((requirement) => (requirement.category === "years-of-experience" && requirement.years) || requirement.category === "education");
}

export function computeFacts(requirements: readonly JdFitRequirement[], records: readonly ActiveApprovedContentRow[], now: number): JdFitFact[] {
  const facts: JdFitFact[] = [];
  for (const requirement of requirements) {
    const fact = computeYearsFact(requirement, records, now) ?? computeEducationFact(requirement, records);
    if (fact) facts.push(fact);
  }
  return facts;
}

/** The passages of an experience that back a fact, in the order the read returned them. */
export function factPassages(experience: FactExperience, passages: readonly ApprovedExperienceSearchResult[]) {
  if (experience.evidence_logical_ids === null) return [...passages];
  if (experience.evidence_logical_ids.length > 0) {
    const wanted = new Set(experience.evidence_logical_ids);
    return passages.filter((passage) => strings(passage.metadata?.evidence_logical_ids).some((id) => wanted.has(id)));
  }
  const needle = experience.text_term ? normalizeTerm(experience.text_term) : "";
  return needle ? passages.filter((passage) => normalizeTerm(passage.child_text ?? "").includes(needle)) : [];
}

/** Fact payload for the report prompt: computed values and the handles that back them, never passage text. */
export function factPayload(fact: JdFitFact, handles: string[]) {
  if (fact.kind === "years") {
    return {
      kind: "years",
      term: fact.term,
      minimum_years: fact.minimum,
      total_years: fact.total_years,
      below_minimum: fact.total_years < fact.minimum,
      counted_experiences: fact.counted_experience_count,
      experiences_with_unknown_period: fact.unknown_period_count,
      evidence_handles: handles,
    };
  }
  return {
    kind: "education",
    education: fact.experiences.map((experience) => ({ title: experience.title, organization: experience.organization })),
    evidence_handles: handles,
  };
}
