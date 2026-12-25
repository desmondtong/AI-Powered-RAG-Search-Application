/** Reads the evidence behind a request again (design D1). The request only says where to look. */
import type { ApprovedExperienceRef, ApprovedExperienceSearchResult } from "../experience/approvedSearch";
import { UNRESOLVED_PASSAGE_CONTEXT, buildExperienceContext, citationFromEvidence, evidenceKey, evidenceLogicalIds, experienceKeyOf, retainedSourceSpan, type EvidenceRecord, type SelectedExperience } from "../jdFit/context";
import type { JdFitCitation, JdFitRequirement } from "../jdFit/contracts";
import { JdFitDeadline } from "../jdFit/generation";
import { resolveCitationLabels, type JdFitLabelLookup, type JdFitPassageRead } from "../jdFit/retrieval";
import { RESUME_TAILOR_EVIDENCE_CHARACTERS } from "./config";
import { ResumeTailorError, type TailorRequest, type TailorRequirement } from "./contracts";

/** The two reads a run may make, already bound to the request's workspace. */
export interface TailorReads {
  readPassages: JdFitPassageRead;
  labelLookup: JdFitLabelLookup;
}

export interface TailorPassage {
  handle: string;
  /** X1, X2, … */
  experience: string;
  text: string;
  attribution: string[];
  activity_status: string[];
  evidence_kinds: string[];
  skills: string[];
  citation: JdFitCitation;
}

export interface TailorExperience {
  id: string;
  title: string | null;
  type: string | null;
  organization: string | null;
  role: string | null;
  period: string | null;
  technologies: string[];
}

export interface UsableRequirement extends Omit<TailorRequirement, "evidence"> {
  /** The passages the report cited for it. */
  handles: string[];
}

export interface TailorEvidence {
  /** Requirements with at least one cited passage left. */
  requirements: UsableRequirement[];
  experiences: TailorExperience[];
  passages: TailorPassage[];
  stale_reference_count: number;
}

/** One read takes at most this many experiences. */
const READ_SIZE = 100;
const refKey = (ref: ApprovedExperienceRef) => `${ref.revision_id}|${ref.logical_experience_id}`;

export async function loadTailorEvidence(request: TailorRequest, reads: TailorReads, deadline: JdFitDeadline, characterBudget = RESUME_TAILOR_EVIDENCE_CHARACTERS): Promise<TailorEvidence> {
  const refs = new Map(request.requirements.flatMap((requirement) => requirement.evidence.map((ref) => [refKey(ref), { revision_id: ref.revision_id, logical_experience_id: ref.logical_experience_id }] as const)));
  const wanted = [...refs.values()];
  const found: ApprovedExperienceSearchResult[] = [];
  try {
    for (let start = 0; start < wanted.length; start += READ_SIZE) {
      found.push(...(await deadline.race(reads.readPassages(wanted.slice(start, start + READ_SIZE)), "tailor-evidence")));
    }
  } catch {
    throw unavailable();
  }

  // Whole experiences: a neighbouring passage often says who did the work.
  const records = found.flatMap((hit): EvidenceRecord[] => {
    const span = retainedSourceSpan(hit);
    if (!span || !hit.child_text?.trim() || !refs.has(refKey(hit))) return [];
    return [{ handle: "", key: evidenceKey(hit, span), hit, span, evidenceLogicalIds: evidenceLogicalIds(hit) }];
  });
  // Without the approved context nobody can tell planned or shared work apart, so the run stops instead of guessing.
  const { resolved } = await resolveCitationLabels({ evidence: records, deadline, lookup: reads.labelLookup }).catch(() => ({ resolved: false }));
  if (!resolved) throw unavailable();
  const contexts = new Map(records.map((record) => [record.key, record]));
  const usable = records.filter(({ passageContext }) => {
    if (!passageContext || passageContext === UNRESOLVED_PASSAGE_CONTEXT) return false;
    const status = passageContext.activity_status;
    return !(status.length > 0 && status.every((value) => value === "planned"));
  });

  const byExperience = new Map<string, ApprovedExperienceSearchResult[]>();
  for (const { hit } of usable) byExperience.set(experienceKeyOf(hit), [...(byExperience.get(experienceKeyOf(hit)) ?? []), hit]);
  const cites = (ref: TailorRequirement["evidence"][number], hit: ApprovedExperienceSearchResult) =>
    refKey(ref) === refKey(hit) && (ref.logical_chunk_id === null || ref.logical_chunk_id === hit.logical_chunk_id);

  const selected = new Map<string, SelectedExperience[]>();
  const references = new Map<string, boolean>();
  for (const requirement of request.requirements) {
    const experiences = new Map<string, SelectedExperience>();
    for (const ref of requirement.evidence) {
      references.set(`${refKey(ref)}|${ref.logical_chunk_id}`, records.some(({ hit }) => cites(ref, hit)));
      for (const { hit } of usable.filter((record) => cites(ref, record.hit))) {
        const key = experienceKeyOf(hit);
        const known = experiences.get(key);
        if (!known) experiences.set(key, { key, source_id: hit.source_id, revision_id: hit.revision_id, logical_experience_id: hit.logical_experience_id, best_rank: experiences.size + 1, hits: [hit] });
        else if (!known.hits.includes(hit)) known.hits.push(hit);
      }
    }
    selected.set(requirement.requirement_id, [...experiences.values()]);
  }

  const context = buildExperienceContext({
    requirements: request.requirements as unknown as JdFitRequirement[],
    selected,
    passagesByExperience: byExperience,
    characterBudget,
  });
  const labels = new Map((context.experiences ?? []).map((group) => [group.key, group.label]));
  const experiences = new Map<string, TailorExperience>();
  const passages = context.evidence.map((record): TailorPassage => {
    const { labels: citationLabels, passageContext } = contexts.get(record.key)!;
    const approved = passageContext!;
    const id = labels.get(experienceKeyOf(record.hit))!;
    experiences.set(id, {
      id,
      title: approved.experience_title,
      type: approved.experience_type,
      organization: approved.organization,
      role: approved.role,
      period: approved.period,
      technologies: approved.technologies,
    });
    return {
      handle: record.handle,
      experience: id,
      text: record.hit.child_text,
      attribution: approved.attribution,
      activity_status: approved.activity_status,
      evidence_kinds: approved.evidence_kinds,
      skills: approved.skills,
      citation: citationFromEvidence({ ...record, labels: citationLabels }),
    };
  });
  return {
    requirements: request.requirements.flatMap(({ requirement_id, text, importance, fit, key_terms }) => {
      const handles = context.handlesByRequirement.get(requirement_id) ?? [];
      return handles.length > 0 ? [{ requirement_id, text, importance, fit, key_terms, handles }] : [];
    }),
    experiences: [...experiences.values()],
    passages,
    stale_reference_count: [...references.values()].filter((current) => !current).length,
  };
}

function unavailable() {
  return new ResumeTailorError("evidence-unavailable", "Your approved evidence could not be read. Try again.", 502);
}
