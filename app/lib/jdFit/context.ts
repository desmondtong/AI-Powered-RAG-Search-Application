import type { ApprovedExperienceSearchResult, ApprovedRevisionContentRow } from "../experience/approvedSearch";
import { JD_FIT_CONTEXT_CHARACTERS, JD_FIT_EXPERIENCES_PER_REQUIREMENT } from "./config";
import {
  JD_FIT_EVIDENCE_KINDS,
  JD_FIT_EXPERIENCE_TYPES,
  type JdFitCitation,
  type JdFitEvidenceKind,
  type JdFitExperienceType,
  type JdFitRequirement,
} from "./contracts";
import { factPassages, type JdFitFact } from "./facts";
import type { RequirementEvidence } from "./retrieval";

export interface RetainedSourceSpan {
  block_id: string;
  start: number;
  end: number;
}

export interface EvidenceRecord {
  handle: string;
  key: string;
  hit: ApprovedExperienceSearchResult;
  span: RetainedSourceSpan;
  evidenceLogicalIds: string[];
  /** Filled after retrieval from the cited revision's approved content; absent when the lookup did not resolve. */
  labels?: CitationLabels;
  /** The passage's approved context for the fit judge; every value null when it could not be resolved. */
  passageContext?: PassageContext;
}

/** Approved context sent to the fit judge with each passage. Read from approved content, never from the model. */
export interface PassageContext {
  experience_title: string | null;
  experience_type: JdFitExperienceType | null;
  organization: string | null;
  role: string | null;
  period: string | null;
  technologies: string[];
  evidence_kinds: JdFitEvidenceKind[];
  attribution: string[];
  activity_status: string[];
  skills: string[];
}

export const UNRESOLVED_PASSAGE_CONTEXT: PassageContext = Object.freeze({
  experience_title: null,
  experience_type: null,
  organization: null,
  role: null,
  period: null,
  technologies: [],
  evidence_kinds: [],
  attribution: [],
  activity_status: [],
  skills: [],
}) as PassageContext;

export interface CitationLabels {
  experience_title: string | null;
  experience_type: JdFitExperienceType;
  evidence_kinds: JdFitEvidenceKind[];
}

/**
 * Used when a citation's labels cannot be resolved. A project with a null title shows no title segment, so this
 * fallback never presents an invented label.
 */
export const UNRESOLVED_CITATION_LABELS: CitationLabels = Object.freeze({
  experience_title: null,
  experience_type: "project",
  evidence_kinds: [],
}) as CitationLabels;

export interface EvidenceContextStats {
  retrieved_count: number;
  deduped_evidence_count: number;
  context_evidence_count: number;
  trimmed_evidence_count: number;
  context_characters: number;
  context_character_budget: number;
  context_truncated: boolean;
}

/** One experience sent to the judge: its approved context once, then its passages (design D3). */
export interface ExperienceGroup {
  /** Prompt label such as X1, assigned in packing order. */
  label: string;
  key: string;
  /** Handles of the experience's passages in the context, in document order. */
  handles: string[];
  /** True when the experience did not fit whole and only its retrieved passages were sent. */
  partial: boolean;
}

export interface ExperienceContextStats {
  experiences_selected: number;
  whole_experiences: number;
  partial_experiences: number;
  passages_expanded: number;
  stale_experience_count: number;
}

/** A computed fact with the handles of the passages that back it, as sent to the judge. */
export interface ContextFact {
  fact: JdFitFact;
  handles: string[];
}

export interface EvidenceContext {
  evidence: EvidenceRecord[];
  handlesByRequirement: Map<string, string[]>;
  stats: EvidenceContextStats;
  /** Present when evidence was selected and expanded by experience; passages are then grouped for the judge. */
  experiences?: ExperienceGroup[];
  experiencesByRequirement?: Map<string, string[]>;
  experienceStats?: ExperienceContextStats;
  /** Computed facts per requirement (design D4); never citable themselves. */
  facts?: ContextFact[];
}

/** Reads the retained span anchor ingestion stores on every published child chunk. */
export function retainedSourceSpan(hit: ApprovedExperienceSearchResult): RetainedSourceSpan | null {
  const span = hit.metadata?.source_span;
  if (!span || typeof span !== "object" || Array.isArray(span)) return null;
  const { block_id: blockId, start, end } = span as Record<string, unknown>;
  if (typeof blockId !== "string" || !blockId) return null;
  if (!Number.isInteger(start) || !Number.isInteger(end) || (start as number) < 0 || (end as number) <= (start as number)) {
    return null;
  }
  return { block_id: blockId, start: start as number, end: end as number };
}

function evidenceLogicalIds(hit: ApprovedExperienceSearchResult) {
  const ids = hit.metadata?.evidence_logical_ids;
  return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === "string" && id.length > 0) : [];
}

/**
 * Identity of one retrieved passage. Logical chunk IDs are preferred; when absent, the physical row ID plus the
 * retained span keeps the key unique. Revision ID is included because logical IDs are shared across revisions.
 */
export function evidenceKey(hit: ApprovedExperienceSearchResult, span: RetainedSourceSpan) {
  const passage = hit.logical_chunk_id ?? `${hit.id}@${span.block_id}:${span.start}-${span.end}`;
  return `${hit.source_id}|${hit.revision_id}|${passage}`;
}

/** Identity of the experience a passage belongs to, within its revision. */
export function experienceKeyOf(hit: Pick<ApprovedExperienceSearchResult, "source_id" | "revision_id" | "logical_experience_id">) {
  return `${hit.source_id}|${hit.revision_id}|${hit.logical_experience_id}`;
}

/**
 * Deduplicates retrieved passages and fits them into the character budget deterministically: passages are taken
 * round-robin by rank across requirements in order, so every requirement keeps its best hits before any keeps more.
 */
export function buildEvidenceContext(
  requirements: JdFitRequirement[],
  retrieved: RequirementEvidence[],
  characterBudget = JD_FIT_CONTEXT_CHARACTERS,
): EvidenceContext {
  const hitsByRequirement = new Map(retrieved.map((entry) => [entry.requirement_id, entry.hits]));
  const ordered = requirements.map((requirement) => ({
    requirementId: requirement.requirement_id,
    hits: hitsByRequirement.get(requirement.requirement_id) ?? [],
  }));

  let retrievedCount = 0;
  const unique = new Map<string, { hit: ApprovedExperienceSearchResult; span: RetainedSourceSpan }>();
  const keysByRequirement = new Map<string, string[]>();
  let unanchored = 0;
  for (const { requirementId, hits } of ordered) {
    const keys: string[] = [];
    for (const hit of hits) {
      retrievedCount += 1;
      const span = retainedSourceSpan(hit);
      if (!span || !hit.child_text?.trim()) {
        unanchored += 1;
        keys.push("");
        continue;
      }
      const key = evidenceKey(hit, span);
      if (!unique.has(key)) unique.set(key, { hit, span });
      keys.push(key);
    }
    keysByRequirement.set(requirementId, keys);
  }

  const included = new Map<string, EvidenceRecord>();
  const considered = new Set<string>();
  let characters = 0;
  const maxRank = Math.max(0, ...ordered.map((entry) => entry.hits.length));
  for (let rank = 0; rank < maxRank; rank += 1) {
    for (const { requirementId } of ordered) {
      const key = keysByRequirement.get(requirementId)?.[rank];
      if (!key || considered.has(key)) continue;
      considered.add(key);
      const candidate = unique.get(key)!;
      const length = candidate.hit.child_text.length;
      if (characters + length > characterBudget) continue;
      characters += length;
      included.set(key, {
        handle: `E${included.size + 1}`,
        key,
        hit: candidate.hit,
        span: candidate.span,
        evidenceLogicalIds: evidenceLogicalIds(candidate.hit),
      });
    }
  }

  const handlesByRequirement = new Map<string, string[]>();
  for (const { requirementId } of ordered) {
    const handles: string[] = [];
    for (const key of keysByRequirement.get(requirementId) ?? []) {
      const record = key ? included.get(key) : undefined;
      if (record && !handles.includes(record.handle)) handles.push(record.handle);
    }
    handlesByRequirement.set(requirementId, handles);
  }

  const trimmed = unique.size - included.size + unanchored;
  return {
    evidence: [...included.values()],
    handlesByRequirement,
    stats: {
      retrieved_count: retrievedCount,
      deduped_evidence_count: unique.size,
      context_evidence_count: included.size,
      trimmed_evidence_count: trimmed,
      context_characters: characters,
      context_character_budget: characterBudget,
      context_truncated: trimmed > 0,
    },
  };
}

/** One experience chosen for a requirement, with the requirement's hits in it. */
export interface SelectedExperience {
  key: string;
  source_id: string;
  revision_id: string;
  logical_experience_id: string;
  /** 1-based position of the experience's best hit in the requirement's ranked list. */
  best_rank: number;
  hits: ApprovedExperienceSearchResult[];
}

/**
 * Groups a requirement's ranked hits by experience and keeps the best `limit`: by best hit rank, then more hits, then
 * first appearance (design D3).
 */
export function selectExperiences(hits: readonly ApprovedExperienceSearchResult[], limit = JD_FIT_EXPERIENCES_PER_REQUIREMENT): SelectedExperience[] {
  const groups = new Map<string, SelectedExperience & { first: number }>();
  hits.forEach((hit, index) => {
    const key = experienceKeyOf(hit);
    const group = groups.get(key);
    if (group) {
      group.hits.push(hit);
      return;
    }
    groups.set(key, {
      key,
      source_id: hit.source_id,
      revision_id: hit.revision_id,
      logical_experience_id: hit.logical_experience_id,
      best_rank: index + 1,
      hits: [hit],
      first: index,
    });
  });
  return [...groups.values()]
    .sort((a, b) => a.best_rank - b.best_rank || b.hits.length - a.hits.length || a.first - b.first)
    .slice(0, Math.max(0, limit))
    .map((group): SelectedExperience => ({
      key: group.key,
      source_id: group.source_id,
      revision_id: group.revision_id,
      logical_experience_id: group.logical_experience_id,
      best_rank: group.best_rank,
      hits: group.hits,
    }));
}

export interface BuildExperienceContextInput {
  requirements: JdFitRequirement[];
  /** Selected experiences per requirement ID, best first. */
  selected: ReadonlyMap<string, SelectedExperience[]>;
  /** Every active passage of each selected experience, in document order; a stale experience has none. */
  passagesByExperience: ReadonlyMap<string, ApprovedExperienceSearchResult[]>;
  characterBudget?: number;
  /**
   * Handles already assigned in this report, by evidence key. Shared across batches so a passage keeps one handle
   * however many batches send it (design D5); new passages get the next number and are added.
   */
  handleRegistry?: Map<string, string>;
  /** Computed facts for these requirements; their backing passages are packed ahead of the round-robin. */
  facts?: readonly JdFitFact[];
}

/**
 * Packs whole experiences into the budget (design D3). Round-robin over experience rank across requirements in order,
 * so each requirement gets its best experience before any gets a second. An experience that does not fit whole falls
 * back to the requirement's own hit passages in it and is marked partial. Passages shared by several experiences'
 * selections are included once.
 */
export function buildExperienceContext(input: BuildExperienceContextInput): EvidenceContext {
  const budget = input.characterBudget ?? JD_FIT_CONTEXT_CHARACTERS;
  const included = new Map<string, EvidenceRecord>();
  const groups = new Map<string, ExperienceGroup & { passageKeys: string[] }>();
  const stale = new Set<string>();
  let characters = 0;
  let retrievedCount = 0;
  const distinctHits = new Set<string>();

  const anchored = (passages: readonly ApprovedExperienceSearchResult[]) =>
    passages
      .map((hit) => ({ hit, span: retainedSourceSpan(hit) }))
      .filter((entry): entry is { hit: ApprovedExperienceSearchResult; span: RetainedSourceSpan } => Boolean(entry.span && entry.hit.child_text?.trim()))
      .map((entry) => ({ ...entry, key: evidenceKey(entry.hit, entry.span) }));

  for (const requirement of input.requirements) {
    for (const experience of input.selected.get(requirement.requirement_id) ?? []) {
      for (const hit of experience.hits) {
        retrievedCount += 1;
        const span = retainedSourceSpan(hit);
        if (span) distinctHits.add(evidenceKey(hit, span));
      }
    }
  }

  const registry = input.handleRegistry ?? new Map<string, string>();
  const assignHandle = (key: string) => {
    let handle = registry.get(key);
    if (!handle) {
      handle = `E${registry.size + 1}`;
      registry.set(key, handle);
    }
    return handle;
  };

  const include = (entry: { hit: ApprovedExperienceSearchResult; span: RetainedSourceSpan; key: string }) => {
    if (included.has(entry.key)) return true;
    if (characters + entry.hit.child_text.length > budget) return false;
    characters += entry.hit.child_text.length;
    included.set(entry.key, {
      handle: assignHandle(entry.key),
      key: entry.key,
      hit: entry.hit,
      span: entry.span,
      evidenceLogicalIds: evidenceLogicalIds(entry.hit),
    });
    return true;
  };

  // Facts first (design D4): each fact's backing passages, so the judge can cite what the fact was computed from.
  const requirementIds = new Set(input.requirements.map((requirement) => requirement.requirement_id));
  const factEntries: Array<{ fact: JdFitFact; keys: string[]; groupKeys: string[] }> = [];
  for (const fact of input.facts ?? []) {
    if (!requirementIds.has(fact.requirement_id)) continue;
    const entry = { fact, keys: [] as string[], groupKeys: [] as string[] };
    factEntries.push(entry);
    for (const experience of fact.experiences) {
      const passages = anchored(input.passagesByExperience.get(experience.key) ?? []);
      if (passages.length === 0) continue;
      const backing = anchored(factPassages(experience, passages.map((passage) => passage.hit)));
      const added = backing.filter((passage) => include(passage));
      if (added.length === 0) continue;
      entry.keys.push(...added.map((passage) => passage.key));
      entry.groupKeys.push(experience.key);
      if (!groups.has(experience.key)) {
        groups.set(experience.key, {
          label: `X${groups.size + 1}`,
          key: experience.key,
          handles: [],
          partial: passages.some((passage) => !included.has(passage.key)),
          passageKeys: passages.map((passage) => passage.key),
        });
      }
    }
  }

  const maxRank = Math.max(0, ...input.requirements.map((requirement) => input.selected.get(requirement.requirement_id)?.length ?? 0));
  for (let rank = 0; rank < maxRank; rank += 1) {
    for (const requirement of input.requirements) {
      const experience = input.selected.get(requirement.requirement_id)?.[rank];
      if (!experience) continue;
      const passages = anchored(input.passagesByExperience.get(experience.key) ?? []);
      if (passages.length === 0) {
        stale.add(experience.key);
        continue;
      }
      let group = groups.get(experience.key);
      if (group && !group.partial) continue;
      const missing = passages.filter((entry) => !included.has(entry.key));
      const cost = missing.reduce((sum, entry) => sum + entry.hit.child_text.length, 0);
      const whole = characters + cost <= budget;
      const chosen = whole ? missing : anchored(experience.hits).filter((entry) => passages.some((passage) => passage.key === entry.key));
      const added = chosen.filter((entry) => include(entry));
      if (!group && (whole || added.length > 0)) {
        group = { label: `X${groups.size + 1}`, key: experience.key, handles: [], partial: !whole, passageKeys: passages.map((entry) => entry.key) };
        groups.set(experience.key, group);
      } else if (group && whole) {
        group.partial = false;
      }
    }
  }

  for (const group of groups.values()) {
    group.handles = group.passageKeys.map((key) => included.get(key)?.handle).filter((handle): handle is string => Boolean(handle));
    group.partial = group.passageKeys.some((key) => !included.has(key));
  }

  const handlesByRequirement = new Map<string, string[]>();
  const experiencesByRequirement = new Map<string, string[]>();
  for (const requirement of input.requirements) {
    const handles: string[] = [];
    const labels: string[] = [];
    for (const entry of factEntries.filter((candidate) => candidate.fact.requirement_id === requirement.requirement_id)) {
      for (const key of entry.groupKeys) {
        const label = groups.get(key)?.label;
        if (label && !labels.includes(label)) labels.push(label);
      }
      for (const key of entry.keys) {
        const handle = included.get(key)?.handle;
        if (handle && !handles.includes(handle)) handles.push(handle);
      }
    }
    for (const experience of input.selected.get(requirement.requirement_id) ?? []) {
      const group = groups.get(experience.key);
      if (!group) continue;
      if (!labels.includes(group.label)) labels.push(group.label);
      for (const handle of group.handles) if (!handles.includes(handle)) handles.push(handle);
    }
    handlesByRequirement.set(requirement.requirement_id, handles);
    experiencesByRequirement.set(requirement.requirement_id, labels);
  }

  const evidence = [...included.values()];
  const expanded = evidence.filter((record) => !distinctHits.has(record.key)).length;
  const groupList = [...groups.values()].map((group): ExperienceGroup => ({ label: group.label, key: group.key, handles: group.handles, partial: group.partial }));
  const trimmed = Math.max(0, distinctHits.size - evidence.filter((record) => distinctHits.has(record.key)).length);
  return {
    evidence,
    handlesByRequirement,
    experiences: groupList,
    experiencesByRequirement,
    facts: factEntries.map((entry) => ({
      fact: entry.fact,
      handles: entry.keys.map((key) => included.get(key)?.handle).filter((handle): handle is string => Boolean(handle)),
    })),
    stats: {
      retrieved_count: retrievedCount,
      deduped_evidence_count: distinctHits.size,
      context_evidence_count: evidence.length,
      trimmed_evidence_count: trimmed,
      context_characters: characters,
      context_character_budget: budget,
      context_truncated: trimmed > 0 || groupList.some((group) => group.partial),
    },
    experienceStats: {
      experiences_selected: new Set(input.requirements.flatMap((requirement) => (input.selected.get(requirement.requirement_id) ?? []).map((experience) => experience.key))).size,
      whole_experiences: groupList.filter((group) => !group.partial).length,
      partial_experiences: groupList.filter((group) => group.partial).length,
      passages_expanded: expanded,
      stale_experience_count: stale.size,
    },
  };
}

interface RevisionLabelIndex {
  sourceId: string;
  experiences: Map<
    string,
    { title: string | null; type: JdFitExperienceType; organization: string | null; role: string | null; period: string | null; technologies: string[] }
  >;
  evidence: Map<string, { kind: JdFitEvidenceKind; order: number; attribution: string | null; activity_status: string | null; skills: string[] }>;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function isExperienceType(value: unknown): value is JdFitExperienceType {
  return (JD_FIT_EXPERIENCE_TYPES as readonly unknown[]).includes(value);
}

function isEvidenceKind(value: unknown): value is JdFitEvidenceKind {
  return (JD_FIT_EVIDENCE_KINDS as readonly unknown[]).includes(value);
}

function titleValue(title: unknown): string | null {
  const value = asRecord(title)?.value;
  return typeof value === "string" && value.trim() ? value : null;
}

/** `start – end`, or whichever end the approved period states. */
function periodValue(period: unknown): string | null {
  const record = asRecord(period);
  const start = titleValue(record?.start);
  const end = titleValue(record?.end);
  if (start && end) return start === end ? start : `${start} – ${end}`;
  return start ?? end;
}

function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string" && entry.trim().length > 0) : [];
}

function stringOrNull(value: unknown) {
  return typeof value === "string" && value ? value : null;
}

/**
 * Indexes approved revision content by revision ID: logical experience ID to title and type, and evidence logical ID
 * to kind and its position in the approved JSON. Malformed entries are skipped rather than guessed.
 */
export function buildCitationLabelIndex(rows: readonly ApprovedRevisionContentRow[]): Map<string, RevisionLabelIndex> {
  const index = new Map<string, RevisionLabelIndex>();
  for (const row of rows) {
    const experiences = asRecord(row?.approved_json)?.experiences;
    if (typeof row?.id !== "string" || typeof row.source_id !== "string" || !Array.isArray(experiences)) continue;
    const entry: RevisionLabelIndex = { sourceId: row.source_id, experiences: new Map(), evidence: new Map() };
    let order = 0;
    for (const rawExperience of experiences) {
      const experience = asRecord(rawExperience);
      if (!experience || typeof experience.logical_id !== "string" || !isExperienceType(experience.type)) continue;
      entry.experiences.set(experience.logical_id, {
        title: titleValue(experience.title),
        type: experience.type,
        organization: titleValue(experience.organization),
        role: titleValue(experience.role),
        period: periodValue(experience.period),
        technologies: stringList(asRecord(experience.technologies)?.value),
      });
      for (const rawItem of Array.isArray(experience.evidence_items) ? experience.evidence_items : []) {
        const item = asRecord(rawItem);
        if (!item || typeof item.logical_id !== "string" || !isEvidenceKind(item.kind)) continue;
        entry.evidence.set(item.logical_id, {
          kind: item.kind,
          order: order++,
          attribution: stringOrNull(item.attribution),
          activity_status: stringOrNull(item.activity_status),
          skills: stringList(item.skills),
        });
      }
    }
    index.set(row.id, entry);
  }
  return index;
}

/** Labels for one record, read only from the record's own revision; anything unresolved falls back to no label. */
export function citationLabelsFor(record: EvidenceRecord, index: ReadonlyMap<string, RevisionLabelIndex>): CitationLabels {
  const revision = index.get(record.hit.revision_id);
  if (!revision || revision.sourceId !== record.hit.source_id) return UNRESOLVED_CITATION_LABELS;
  const experience = revision.experiences.get(record.hit.logical_experience_id);
  if (!experience) return UNRESOLVED_CITATION_LABELS;
  const kinds = citedEvidence(record, revision).map((item) => item.kind);
  return {
    experience_title: experience.title,
    experience_type: experience.type,
    evidence_kinds: [...new Set(kinds)],
  };
}

type IndexedEvidence = RevisionLabelIndex["evidence"] extends Map<string, infer V> ? V : never;

function citedEvidence(record: EvidenceRecord, revision: RevisionLabelIndex): IndexedEvidence[] {
  return record.evidenceLogicalIds
    .map((id) => revision.evidence.get(id))
    .filter((item): item is IndexedEvidence => Boolean(item))
    .sort((a, b) => a.order - b.order);
}

/** The approved context the fit judge receives for one passage, from the passage's own revision only. */
export function passageContextFor(record: EvidenceRecord, index: ReadonlyMap<string, RevisionLabelIndex>): PassageContext {
  const revision = index.get(record.hit.revision_id);
  if (!revision || revision.sourceId !== record.hit.source_id) return UNRESOLVED_PASSAGE_CONTEXT;
  const experience = revision.experiences.get(record.hit.logical_experience_id);
  if (!experience) return UNRESOLVED_PASSAGE_CONTEXT;
  const items = citedEvidence(record, revision);
  const distinct = (values: Array<string | null>) => [...new Set(values.filter((value): value is string => Boolean(value)))];
  return {
    experience_title: experience.title,
    experience_type: experience.type,
    organization: experience.organization,
    role: experience.role,
    period: experience.period,
    technologies: [...experience.technologies],
    evidence_kinds: [...new Set(items.map((item) => item.kind))],
    attribution: distinct(items.map((item) => item.attribution)),
    activity_status: distinct(items.map((item) => item.activity_status)),
    skills: distinct(items.flatMap((item) => item.skills)),
  };
}

/** Attaches labels to every context record from approved revision content rows. */
export function attachCitationLabels(evidence: EvidenceRecord[], rows: readonly ApprovedRevisionContentRow[]) {
  const index = buildCitationLabelIndex(rows);
  for (const record of evidence) {
    record.labels = citationLabelsFor(record, index);
    record.passageContext = passageContextFor(record, index);
  }
}

/** Resolves a context handle to the retained approved passage it stands for. */
export function citationFromEvidence(record: EvidenceRecord): JdFitCitation {
  const labels = record.labels ?? UNRESOLVED_CITATION_LABELS;
  return {
    evidence_handle: record.handle,
    source_id: record.hit.source_id,
    source_file_name: record.hit.parent?.source_file_name ?? "",
    revision_id: record.hit.revision_id,
    approved_content_hash: record.hit.approved_content_hash,
    logical_experience_id: record.hit.logical_experience_id,
    logical_parent_id: record.hit.logical_parent_id,
    logical_chunk_id: record.hit.logical_chunk_id,
    evidence_logical_ids: record.evidenceLogicalIds,
    experience_title: labels.experience_title,
    experience_type: labels.experience_type,
    evidence_kinds: [...labels.evidence_kinds],
    source_span: record.span,
    quote: record.hit.child_text,
  };
}
