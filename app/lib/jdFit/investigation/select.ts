import type { JdFitAssessment, JdFitInvestigationTrigger, JdFitRequirement } from "../contracts";

export interface InvestigationCandidate {
  requirement: JdFitRequirement;
  assessment: JdFitAssessment;
  trigger: JdFitInvestigationTrigger;
}

/** Why a validated first-pass assessment deserves a second look, or null when it stands (design D1). */
export function investigationTrigger(requirement: JdFitRequirement, assessment: JdFitAssessment): JdFitInvestigationTrigger | null {
  if (assessment.fit !== "strong") return "not-strong";
  return requirement.linked_conditions ? "linked-conditions" : null;
}

/** Doubtful requirements in investigation order: required before preferred, JD order within each, cut at `cap`. */
export function selectForInvestigation(
  requirements: readonly JdFitRequirement[],
  assessments: readonly JdFitAssessment[],
  cap: number,
): { selected: InvestigationCandidate[]; overCap: number } {
  const byId = new Map(assessments.map((assessment) => [assessment.requirement_id, assessment]));
  const candidates = requirements.flatMap((requirement): InvestigationCandidate[] => {
    const assessment = byId.get(requirement.requirement_id);
    const trigger = assessment ? investigationTrigger(requirement, assessment) : null;
    return assessment && trigger ? [{ requirement, assessment, trigger }] : [];
  });
  const ordered = [
    ...candidates.filter(({ requirement }) => requirement.importance === "required"),
    ...candidates.filter(({ requirement }) => requirement.importance !== "required"),
  ];
  const selected = ordered.slice(0, Math.max(0, cap));
  return { selected, overCap: ordered.length - selected.length };
}
