import type { ActiveApprovedContentRow, ApprovedExperienceSearchResult } from "../../experience/approvedSearch";
import {
  UNRESOLVED_PASSAGE_CONTEXT,
  buildCitationLabelIndex,
  evidenceKey,
  evidenceLogicalIds,
  experienceKeyOf,
  retainedSourceSpan,
  type EvidenceContext,
  type EvidenceRecord,
} from "../context";
import type { JdFitDeadline } from "../generation";
import { resolveCitationLabels, type JdFitActiveContentRead, type JdFitLabelLookup, type JdFitPassageRead, type JdFitSearch } from "../retrieval";

/** The evidence reads an investigation may use, already bound to the request's workspace. */
export interface InvestigationReads {
  search: JdFitSearch;
  readPassages: JdFitPassageRead;
  readActiveContent: JdFitActiveContentRead;
  labelLookup: JdFitLabelLookup;
}

/** One active experience under its label. */
export interface LabelledExperience {
  label: string;
  key: string;
  source_id: string;
  revision_id: string;
  logical_experience_id: string;
}

/**
 * Evidence shared by the investigations of one report: passages under the report's handles, experience labels, and one
 * read of the active approved records. What an investigation has been *shown* is kept in its own graph state, not here.
 */
export class InvestigationEvidence {
  private readonly records = new Map<string, EvidenceRecord>();
  private readonly byKey = new Map<string, LabelledExperience>();
  private readonly byLabel = new Map<string, LabelledExperience>();
  private content: Promise<ActiveApprovedContentRow[]> | null = null;

  constructor(
    readonly reads: InvestigationReads,
    private readonly handleRegistry: Map<string, string>,
    contexts: readonly EvidenceContext[],
  ) {
    for (const record of contexts.flatMap((context) => context.evidence)) {
      if (!this.records.has(record.handle)) this.records.set(record.handle, record);
    }
  }

  record(handle: string) {
    return this.records.get(handle);
  }

  experienceByLabel(label: string) {
    return this.byLabel.get(label);
  }

  label(experience: Omit<LabelledExperience, "label" | "key">): LabelledExperience {
    const key = experienceKeyOf(experience);
    const known = this.byKey.get(key);
    if (known) return known;
    const labelled = {
      label: `X${this.byKey.size + 1}`,
      key,
      source_id: experience.source_id,
      revision_id: experience.revision_id,
      logical_experience_id: experience.logical_experience_id,
    };
    this.byKey.set(key, labelled);
    this.byLabel.set(labelled.label, labelled);
    return labelled;
  }

  /** Turns read passages into records under the report's handles, in order, with their approved context resolved. */
  async toRecords(hits: readonly ApprovedExperienceSearchResult[], deadline: JdFitDeadline): Promise<EvidenceRecord[]> {
    const records = new Map<string, EvidenceRecord>();
    for (const hit of hits) {
      const span = retainedSourceSpan(hit);
      if (!span || !hit.child_text?.trim()) continue;
      const key = evidenceKey(hit, span);
      const handle = this.handleRegistry.get(key) ?? `E${this.handleRegistry.size + 1}`;
      this.handleRegistry.set(key, handle);
      const record = this.records.get(handle) ?? { handle, key, hit, span, evidenceLogicalIds: evidenceLogicalIds(hit) };
      this.records.set(handle, record);
      records.set(handle, record);
    }
    const list = [...records.values()];
    await resolveCitationLabels({ evidence: list.filter((record) => !record.passageContext), deadline, lookup: this.reads.labelLookup });
    return list;
  }

  /** Active approved records, read once per report. A failed read is not kept, so a later call can try again. */
  activeContent(deadline: JdFitDeadline): Promise<ActiveApprovedContentRow[]> {
    this.content ??= this.reads.readActiveContent().catch((error) => {
      this.content = null;
      throw error;
    });
    return deadline.race(this.content, "investigation");
  }

  /** Every active experience with its label and approved context, in record order. */
  async listExperiences(deadline: JdFitDeadline) {
    const rows = await this.activeContent(deadline);
    const index = buildCitationLabelIndex(rows.map((row) => ({ id: row.revision_id, source_id: row.source_id, approved_json: row.approved_json })));
    return rows.flatMap((row) =>
      [...(index.get(row.revision_id)?.experiences ?? [])].map(([logicalId, context]) => ({
        experience: this.label({ source_id: row.source_id, revision_id: row.revision_id, logical_experience_id: logicalId }).label,
        ...context,
      })),
    );
  }
}

function passagePayload(record: EvidenceRecord) {
  const context = record.passageContext ?? UNRESOLVED_PASSAGE_CONTEXT;
  return {
    handle: record.handle,
    text: record.hit.child_text,
    evidence_kinds: context.evidence_kinds,
    attribution: context.attribution,
    activity_status: context.activity_status,
    skills: context.skills,
  };
}

export interface ShownPassages {
  experiences: unknown[];
  /** Handles and experience labels the agent has now seen. */
  handles: string[];
  labels: string[];
  notShown: number;
}

/**
 * Passages grouped under their experience, best first, cut to `characters` at a whole passage. Only what is in the
 * payload counts as shown, so a passage that was cut cannot be cited.
 */
export function showPassages(evidence: InvestigationEvidence, records: readonly EvidenceRecord[], characters: number): ShownPassages {
  const groups = new Map<string, { experience: string; context: unknown; passages: unknown[] }>();
  const handles: string[] = [];
  let used = 0;
  for (const record of records) {
    const { label } = evidence.label(record.hit);
    const passage = passagePayload(record);
    const context = record.passageContext ?? UNRESOLVED_PASSAGE_CONTEXT;
    const known = groups.get(label);
    const group = known ?? {
      experience: label,
      context: {
        title: context.experience_title,
        type: context.experience_type,
        organization: context.organization,
        role: context.role,
        period: context.period,
        technologies: context.technologies,
      },
      passages: [],
    };
    const cost = JSON.stringify(passage).length + 1 + (known ? 0 : JSON.stringify(group).length + 1);
    if (used + cost > characters) break;
    used += cost;
    group.passages.push(passage);
    groups.set(label, group);
    handles.push(record.handle);
  }
  return { experiences: [...groups.values()], handles, labels: [...groups.keys()], notShown: records.length - handles.length };
}
