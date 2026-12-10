import type { ActivityStatusValue, AttributionValue, EvidenceKindValue, ExperienceTypeValue } from "../valueLists";

/**
 * Plain-language labels for the structured schema's values. The API values stay the option values and the saved data;
 * these are what the review rail, block chooser and citation captions show instead of the raw strings.
 */

export const EVIDENCE_KIND_LABELS: Record<EvidenceKindValue, { label: string; hint: string }> = {
  background: { label: "Background", hint: "Context that sets the scene before the work." },
  goal: { label: "Goal", hint: "What the work set out to achieve." },
  scope: { label: "Scope", hint: "How big the work was: users, systems, team or budget." },
  responsibility: { label: "Responsibility", hint: "What you were accountable for." },
  contribution: { label: "Contribution", hint: "Something you built, did or delivered." },
  challenge: { label: "Challenge", hint: "A problem or constraint you had to work through." },
  decision: { label: "Decision", hint: "A choice you made and why." },
  outcome: { label: "Outcome", hint: "A result, ideally measurable." },
  reflection: { label: "Reflection", hint: "What you learned or would do differently." },
};

export const ATTRIBUTION_LABELS: Record<AttributionValue, string> = {
  individual: "Solo",
  team: "Team",
  unspecified: "Not stated",
};

export const ACTIVITY_STATUS_LABELS: Record<ActivityStatusValue, string> = {
  completed: "Finished",
  ongoing: "Ongoing",
  planned: "Planned",
  unspecified: "Not stated",
};

export const EXPERIENCE_TYPE_LABELS: Record<ExperienceTypeValue, string> = {
  project: "Project",
  "general-experience": "General experience",
  education: "Education",
};

/** The label for a kind, falling back to a title-cased value for anything outside the schema (older stored data). */
export function evidenceKindLabel(kind: string): string {
  return (EVIDENCE_KIND_LABELS as Record<string, { label: string }>)[kind]?.label ?? titleCase(kind);
}

/** The one-line hint for a kind, or an empty string for a value outside the schema. */
export function evidenceKindHint(kind: string): string {
  return (EVIDENCE_KIND_LABELS as Record<string, { hint: string }>)[kind]?.hint ?? "";
}

export function attributionLabel(value: string): string {
  return (ATTRIBUTION_LABELS as Record<string, string>)[value] ?? titleCase(value);
}

export function activityStatusLabel(value: string): string {
  return (ACTIVITY_STATUS_LABELS as Record<string, string>)[value] ?? titleCase(value);
}

export function experienceTypeLabel(value: string): string {
  return (EXPERIENCE_TYPE_LABELS as Record<string, string>)[value] ?? titleCase(value);
}

function titleCase(value: string): string {
  const words = value.replace(/[-_]+/g, " ").trim();
  return words ? words[0].toUpperCase() + words.slice(1) : words;
}
