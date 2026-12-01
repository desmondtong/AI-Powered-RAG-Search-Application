/**
 * The allowed values of the structured experience schema, in schema order. This module is the single source of truth
 * and has no imports, so ingestion contracts, the browser-side review workspace and JD-fit can all share it without
 * pulling server code into their bundles.
 */

export const EXPERIENCE_TYPES = ["project", "general-experience", "education"] as const;
export const EVIDENCE_KINDS = [
  "background",
  "goal",
  "scope",
  "responsibility",
  "contribution",
  "challenge",
  "decision",
  "outcome",
  "reflection",
] as const;
export const ATTRIBUTIONS = ["individual", "team", "unspecified"] as const;
export const ACTIVITY_STATUSES = ["completed", "ongoing", "planned", "unspecified"] as const;
export const BLOCK_DISPOSITIONS = ["structural", "excluded"] as const;

export type ExperienceTypeValue = (typeof EXPERIENCE_TYPES)[number];
export type EvidenceKindValue = (typeof EVIDENCE_KINDS)[number];
export type AttributionValue = (typeof ATTRIBUTIONS)[number];
export type ActivityStatusValue = (typeof ACTIVITY_STATUSES)[number];
export type BlockDispositionValue = (typeof BLOCK_DISPOSITIONS)[number];
