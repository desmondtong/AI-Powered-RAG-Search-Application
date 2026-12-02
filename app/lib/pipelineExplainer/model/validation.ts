/**
 * Deterministic validation as `applySafeDowngrades` in `app/lib/jdFit/validation.ts` applies it, for one generated
 * assessment at a time. Unknown handles are dropped; a positive label left without a valid handle becomes missing; a
 * rationale that mentions a handle it does not cite is replaced and a positive label becomes weak; a years total below
 * the minimum caps strong at partial.
 */
export type FitLabel = "strong" | "partial" | "weak" | "missing";

export interface GeneratedClaim {
  label: FitLabel;
  cites: readonly string[];
  rationale: string;
  years?: { total: number; minimum: number };
}

export type ValidationRule = "kept" | "unknown-handle" | "no-valid-citation" | "uncited-mention" | "below-minimum";

export interface ValidatedClaim {
  label: FitLabel;
  cites: string[];
  removed: string[];
  rationaleReplaced: boolean;
  downgraded: boolean;
  rules: ValidationRule[];
}

const POSITIVE = new Set<FitLabel>(["strong", "partial"]);
const HANDLE = /\bE[1-9]\d*\b/g;

export function validateClaim(claim: GeneratedClaim, provided: readonly string[]): ValidatedClaim {
  const known = new Set(provided);
  const unique = [...new Set(claim.cites)];
  const valid = unique.filter((handle) => known.has(handle));
  const removed = unique.filter((handle) => !known.has(handle));
  const rules: ValidationRule[] = [];
  if (removed.length > 0) rules.push("unknown-handle");
  let label = claim.label;
  let cites = valid;
  let rationaleReplaced = false;
  let downgraded = false;
  const mentions = [...new Set(claim.rationale.match(HANDLE) ?? [])];
  if (POSITIVE.has(label) && valid.length === 0) {
    label = "missing";
    rationaleReplaced = true;
    downgraded = true;
    rules.push("no-valid-citation");
  } else if (mentions.some((handle) => !valid.includes(handle))) {
    rationaleReplaced = true;
    downgraded = true;
    rules.push("uncited-mention");
    if (POSITIVE.has(label)) label = "weak";
  }
  if (label === "missing") cites = [];
  if (label === "strong" && claim.years && claim.years.total < claim.years.minimum) {
    label = "partial";
    downgraded = true;
    rules.push("below-minimum");
  }
  if (rules.length === 0) rules.push("kept");
  return { label, cites, removed, rationaleReplaced, downgraded, rules };
}
