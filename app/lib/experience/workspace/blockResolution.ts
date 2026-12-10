import { experienceSpans, orderedBlocks } from "./gate";
import type {
  ActivityStatus,
  Attribution,
  BlockDisposition,
  BlockDispositionKind,
  CanonicalRevision,
  EvidenceItem,
  EvidenceKind,
  ExperienceEntry,
  ExperienceType,
  SourceBlock,
  SourceSpan,
} from "./types";

/** `experienceIndex` value for "New experience…" in the chooser. */
export const NEW_EXPERIENCE = -1;

/** What the reviewer chose in the "Add to …" chooser. */
export interface BlockAssignment {
  /** An existing experience, or NEW_EXPERIENCE to start one from this block. */
  experienceIndex: number;
  /** The type of the new experience when `experienceIndex` is NEW_EXPERIENCE. */
  newExperienceType?: ExperienceType;
  kind: EvidenceKind;
  attribution: Attribution;
  activity_status: ActivityStatus;
}

/** Longest summary prefilled from a block; the reviewer can edit it in the rail. */
export const RESCUED_SUMMARY_MAX = 240;

/** The disposition of every disposed block in the draft. */
export function blockDispositions(draft: CanonicalRevision): Map<string, BlockDispositionKind> {
  return new Map((draft.block_dispositions ?? []).map((entry) => [entry.block_id, entry.disposition]));
}

function summaryFromBlock(text: string) {
  const compact = text.replace(/\s+/g, " ").trim();
  return compact.length <= RESCUED_SUMMARY_MAX ? compact : `${compact.slice(0, RESCUED_SUMMARY_MAX - 1).trimEnd()}…`;
}

function uniqueEvidenceId(draft: CanonicalRevision, experienceIndex: number) {
  const taken = new Set(draft.experiences.flatMap((experience) => experience.evidence_items.map((item) => item.logical_id).filter(Boolean)));
  const prefix = draft.experiences[experienceIndex]?.logical_id ?? `experience-${experienceIndex + 1}`;
  for (let counter = 1; ; counter += 1) {
    const candidate = `${prefix}_review_${String(counter).padStart(4, "0")}`;
    if (!taken.has(candidate)) return candidate;
  }
}

/**
 * Adds a new evidence item spanning the whole block to the chosen experience and removes any disposition the block
 * had (design D8). Mutates `draft`, which is the editor's working copy. Returns the new item's index, or null when
 * the experience or block does not exist.
 */
export function addEvidenceFromBlock(draft: CanonicalRevision, block: SourceBlock, assignment: BlockAssignment): number | null {
  if (assignment.experienceIndex === NEW_EXPERIENCE) {
    if (block.text.length === 0) return null;
    const index = appendExperience(draft, assignment.newExperienceType ?? "project");
    return addEvidenceFromBlock(draft, block, { ...assignment, experienceIndex: index });
  }
  const index = pushEvidenceItem(draft, block, { block_id: block.block_id, start: 0, end: block.text.length }, assignment);
  if (index !== null) {
    draft.block_dispositions = (draft.block_dispositions ?? []).filter((entry) => entry.block_id !== block.block_id);
  }
  return index;
}

/** What the reviewer chose for a new evidence item in the selection popover. */
export type SpanAssignment = Omit<BlockAssignment, "newExperienceType">;

/**
 * Adds a new evidence item in an existing experience whose only passage is `span`, a selection inside `block`; the
 * summary is the selected text. Block dispositions are left alone: a selection never covers a disposed block whole,
 * which is "Add to …"'s job. Mutates `draft`. Returns the new item's index, or null when the experience does not
 * exist or the span is empty or outside the block.
 */
export function addEvidenceFromSpan(draft: CanonicalRevision, block: SourceBlock, span: SourceSpan, assignment: SpanAssignment): number | null {
  if (span.block_id !== block.block_id || span.start < 0 || span.end > block.text.length || span.end <= span.start) return null;
  return pushEvidenceItem(draft, block, span, assignment);
}

/** The one evidence-item builder behind "Add to …" and the selection popover. */
function pushEvidenceItem(draft: CanonicalRevision, block: SourceBlock, span: SourceSpan, assignment: SpanAssignment): number | null {
  const experience = assignment.experienceIndex >= 0 ? draft.experiences[assignment.experienceIndex] : undefined;
  if (!experience || block.text.length === 0) return null;
  const item: EvidenceItem = {
    logical_id: uniqueEvidenceId(draft, assignment.experienceIndex),
    kind: assignment.kind,
    summary: summaryFromBlock(block.text.slice(span.start, span.end)),
    source_refs: [{ block_id: span.block_id, start: span.start, end: span.end }],
    skills: [],
    attribution: assignment.attribution,
    activity_status: assignment.activity_status,
  };
  experience.evidence_items.push(item);
  return experience.evidence_items.length - 1;
}

/** Sets (`excluded`) or clears (null) a block's disposition. Mutates `draft`. */
export function setBlockDisposition(draft: CanonicalRevision, blockId: string, disposition: "excluded" | null) {
  const others = (draft.block_dispositions ?? []).filter((entry) => entry.block_id !== blockId);
  draft.block_dispositions = disposition ? [...others, { block_id: blockId, disposition, reason: "Excluded by the reviewer." }] : others;
}

/** What a batch exclusion changed, so undo restores exactly those blocks (F29). */
export interface BatchExclusion {
  /** The blocks this call set to `excluded`, in the order given. */
  blockIds: string[];
  /** Their dispositions before the call (none for an unassigned block). */
  previous: BlockDisposition[];
}

/**
 * "Exclude all remaining": sets `excluded` on each given block with the single-block rule. Mutates `draft`. Duplicate
 * IDs are excluded once.
 */
export function excludeBlocks(draft: CanonicalRevision, blockIds: readonly string[]): BatchExclusion {
  const ids = [...new Set(blockIds)];
  const wanted = new Set(ids);
  const previous = (draft.block_dispositions ?? []).filter((entry) => wanted.has(entry.block_id)).map((entry) => ({ ...entry }));
  for (const blockId of ids) setBlockDisposition(draft, blockId, "excluded");
  return { blockIds: ids, previous };
}

/** Undoes `excludeBlocks`: clears those blocks' dispositions and puts back what they had. Mutates `draft`. */
export function restoreExclusion(draft: CanonicalRevision, exclusion: BatchExclusion) {
  const changed = new Set(exclusion.blockIds);
  draft.block_dispositions = [
    ...(draft.block_dispositions ?? []).filter((entry) => !changed.has(entry.block_id)),
    ...exclusion.previous.map((entry) => ({ ...entry })),
  ];
}

/**
 * The experience the chooser should start on: the one citing the nearest earlier block, else the nearest later
 * block, else the first experience.
 */
export function suggestedExperienceIndex(draft: CanonicalRevision, blocks: readonly SourceBlock[], blockId: string): number {
  const ordered = orderedBlocks(blocks).map((block) => block.block_id);
  const position = ordered.indexOf(blockId);
  const owner = new Map<string, number>();
  draft.experiences.forEach((experience, index) => {
    for (const span of experienceSpans(experience)) if (!owner.has(span.block_id)) owner.set(span.block_id, index);
  });
  for (let distance = 1; position >= 0 && distance < ordered.length; distance += 1) {
    const before = owner.get(ordered[position - distance]);
    if (before !== undefined) return before;
    const after = owner.get(ordered[position + distance]);
    if (after !== undefined) return after;
  }
  return 0;
}

function uniqueExperienceId(draft: CanonicalRevision) {
  const taken = new Set(draft.experiences.map((experience) => experience.logical_id).filter(Boolean));
  for (let counter = 1; ; counter += 1) {
    const candidate = `review_experience_${String(counter).padStart(4, "0")}`;
    if (!taken.has(candidate)) return candidate;
  }
}

/** Appends an empty experience of `type` with a unique logical id. Mutates `draft`; returns its index. */
export function appendExperience(draft: CanonicalRevision, type: ExperienceType): number {
  const empty = () => ({ value: null, source_refs: [] });
  const experience: ExperienceEntry = {
    logical_id: uniqueExperienceId(draft),
    type,
    title: empty(),
    organization: empty(),
    role: empty(),
    period: { start: empty(), end: empty(), precision: "unknown" },
    technologies: { value: [], source_refs: [] },
    context_refs: [],
    evidence_items: [],
  } as ExperienceEntry;
  draft.experiences.push(experience);
  return draft.experiences.length - 1;
}

/**
 * Removes an experience and returns it, so the caller can offer undo. Blocks only it cited become unassigned again
 * through the gate's usual recomputation. Mutates `draft`.
 */
export function removeExperienceAt(draft: CanonicalRevision, experienceIndex: number): ExperienceEntry | null {
  return draft.experiences.splice(experienceIndex, 1)[0] ?? null;
}

/** Changes an experience's type only; fields the new type does not allow surface as field errors on save. */
export function setExperienceTypeAt(draft: CanonicalRevision, experienceIndex: number, type: ExperienceType) {
  const experience = draft.experiences[experienceIndex];
  if (experience) experience.type = type;
}
