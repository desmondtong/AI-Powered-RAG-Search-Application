import { experienceSpans, orderedBlocks } from "./gate";
import type { ActivityStatus, Attribution, BlockDispositionKind, CanonicalRevision, EvidenceItem, EvidenceKind, SourceBlock } from "./types";

/** What the reviewer chose in the "Add to …" chooser. */
export interface BlockAssignment {
  experienceIndex: number;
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
  const experience = draft.experiences[assignment.experienceIndex];
  if (!experience || block.text.length === 0) return null;
  const item: EvidenceItem = {
    logical_id: uniqueEvidenceId(draft, assignment.experienceIndex),
    kind: assignment.kind,
    summary: summaryFromBlock(block.text),
    source_refs: [{ block_id: block.block_id, start: 0, end: block.text.length }],
    skills: [],
    attribution: assignment.attribution,
    activity_status: assignment.activity_status,
  };
  experience.evidence_items.push(item);
  draft.block_dispositions = (draft.block_dispositions ?? []).filter((entry) => entry.block_id !== block.block_id);
  return experience.evidence_items.length - 1;
}

/** Sets (`excluded`) or clears (null) a block's disposition. Mutates `draft`. */
export function setBlockDisposition(draft: CanonicalRevision, blockId: string, disposition: "excluded" | null) {
  const others = (draft.block_dispositions ?? []).filter((entry) => entry.block_id !== blockId);
  draft.block_dispositions = disposition ? [...others, { block_id: blockId, disposition, reason: "Excluded by the reviewer." }] : others;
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
