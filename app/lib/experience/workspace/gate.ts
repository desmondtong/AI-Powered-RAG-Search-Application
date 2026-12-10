import { GATE } from "./copy";
import { nextVersionNumber } from "./revisionLabels";
import type { CanonicalRevision, DraftFieldError, ExperienceEntry, SourceBlock, SourceDetail, SourceSpan } from "./types";

/** Where a gate item can be fixed, so the gate can link to it. */
export type GateTarget =
  | { kind: "acknowledgement"; field: "warnings" }
  | { kind: "evidence"; experienceIndex: number; evidenceIndex: number }
  | { kind: "experience"; experienceIndex: number }
  | { kind: "block"; blockId: string }
  | { kind: "reload" }
  | { kind: "none" };

export type GateItemKind = "ack-warnings" | "unassigned-blocks" | "missing-spans" | "no-evidence" | "field-error" | "field-errors";

/** One link inside a grouped line: a paragraph of "4 paragraphs not used yet", or one error of "2 fields need fixing". */
export interface GateLink {
  label: string;
  target: GateTarget;
}

export interface GateItem {
  kind: GateItemKind;
  key: string;
  label: string;
  done: boolean;
  /** Acknowledgement items are checkboxes the user ticks; the others are fixed elsewhere. */
  checkbox: boolean;
  target: GateTarget;
  /** Additional targets, e.g. every evidence item that lacks a span. */
  targets?: GateTarget[];
  /** Named links for a grouped line, rendered as wrapping chips (F3). */
  links?: GateLink[];
  /** A stale draft or approval version: the fix is to reload the current draft. */
  stale?: boolean;
  /** How many things this line stands for; a grouped "N evidence items" line counts N towards `remaining`. */
  count: number;
}

export type GateButtonState = "locked" | "save-and-approve" | "approve";

/** One extraction warning and the blocks it names, so the gate can link to them. */
export interface GateWarning {
  text: string;
  blockIds: string[];
}

export interface ApprovalGate {
  items: GateItem[];
  /** The extraction warnings behind the acknowledgement, shown in an expandable list. */
  warnings: GateWarning[];
  remaining: number;
  button: { state: GateButtonState; label: string };
  footer: string;
  /** Block IDs no field of the current draft references and that carry no disposition, in document order. */
  unassignedBlockIds: string[];
}

const STALE_CODES = new Set([
  "draft-version-conflict",
  "draft-version-mismatch",
  "approval-version-conflict",
  "approval-candidate-stale",
  "draft-create-conflict",
]);

/** Server field errors the gate already represents with its own items. */
const COVERED_CODES = new Set(["warnings-unacknowledged", "unassigned-blocks-unacknowledged", "unassigned-block", "no-usable-evidence"]);

/** Blocks in document order with their 1-based "b" labels. */
export function orderedBlocks(blocks: readonly SourceBlock[]): SourceBlock[] {
  return [...blocks].sort((a, b) => a.order - b.order);
}

export function blockLabels(blocks: readonly SourceBlock[]): Map<string, string> {
  // Plain words in review (F12): "Paragraph 3", never the pipeline's "b3".
  return new Map(orderedBlocks(blocks).map((block, index) => [block.block_id, `Paragraph ${index + 1}`]));
}

/** Every span any field of an experience references, matching the server's coverage rule. */
export function experienceSpans(experience: ExperienceEntry): SourceSpan[] {
  return [
    ...experience.title.source_refs,
    ...experience.organization.source_refs,
    ...experience.role.source_refs,
    ...experience.period.start.source_refs,
    ...experience.period.end.source_refs,
    ...experience.technologies.source_refs,
    ...experience.context_refs,
    ...experience.evidence_items.flatMap((item) => item.source_refs),
  ];
}

/**
 * Block IDs no field of the draft references and that carry no `structural` or `excluded` disposition, in document
 * order (the server's `unreferencedBlocks`).
 */
export function unassignedBlocks(draft: CanonicalRevision, blocks: readonly SourceBlock[]): string[] {
  const referenced = new Set(draft.experiences.flatMap(experienceSpans).map((span) => span.block_id));
  const disposed = new Set((draft.block_dispositions ?? []).map((entry) => entry.block_id));
  return orderedBlocks(blocks)
    .map((block) => block.block_id)
    .filter((blockId) => !referenced.has(blockId) && !disposed.has(blockId));
}

/** Blocks a warning names by ID, in document order. */
export function warningBlockIds(text: string, blocks: readonly SourceBlock[]): string[] {
  return orderedBlocks(blocks)
    .map((block) => block.block_id)
    .filter((blockId) => blockId.length > 0 && text.includes(blockId));
}

/** Maps a server field path such as `experiences.0.evidence_items.2.summary` to the card it belongs to. */
export function targetForPath(path: string): GateTarget {
  const evidence = /^experiences\.(\d+)\.evidence_items\.(\d+)/.exec(path);
  if (evidence) return { kind: "evidence", experienceIndex: Number(evidence[1]), evidenceIndex: Number(evidence[2]) };
  const experience = /^experiences\.(\d+)/.exec(path);
  if (experience) return { kind: "experience", experienceIndex: Number(experience[1]) };
  if (path.startsWith("review_acknowledgements.warnings")) return { kind: "acknowledgement", field: "warnings" };
  const block = /^blocks\.(.+)$/.exec(path);
  if (block) return { kind: "block", blockId: block[1] };
  return { kind: "none" };
}

export function isStaleVersionError(error: Pick<DraftFieldError, "code">) {
  return STALE_CODES.has(error.code);
}

/**
 * The single "Before you can approve" checklist: the warnings acknowledgement (only when relevant), one grouped line for
 * the unassigned blocks (resolved in the document pane with "Add to …" or "Exclude", never by a checkbox), evidence items
 * without a span, the no-usable-evidence condition and server errors from the last save or approval (grouped when two
 * or more). Each grouped line counts every thing it stands for, so `remaining` is the same as one line per thing. Approve is
 * enabled only when nothing remains; with unsaved edits the button saves first ("Save & approve").
 */
export function buildApprovalGate(
  draft: CanonicalRevision,
  detail: Pick<SourceDetail, "latest_extraction" | "latest_revision" | "source"> | null,
  fieldErrors: readonly DraftFieldError[],
  dirty: boolean,
): ApprovalGate {
  const blocks = detail?.latest_extraction?.blocks ?? [];
  const labels = blockLabels(blocks);
  const warnings = detail?.latest_extraction?.warnings ?? detail?.latest_revision?.draft_json?.source_warnings ?? [];
  const unassigned = unassignedBlocks(draft, blocks);
  const items: GateItem[] = [];

  if (warnings.length > 0) {
    items.push({
      kind: "ack-warnings",
      key: "ack-warnings",
      label: GATE.warnings(warnings.length),
      done: draft.review_acknowledgements.warnings,
      checkbox: true,
      target: { kind: "acknowledgement", field: "warnings" },
      count: 1,
    });
  }

  if (unassigned.length > 0) {
    // One line for every unassigned block (F3): the list never needs its own scroll, and each paragraph stays one link.
    const links = unassigned.map((blockId) => ({ label: labels.get(blockId) ?? blockId, target: { kind: "block", blockId } as GateTarget }));
    items.push({
      kind: "unassigned-blocks",
      key: "unassigned-blocks",
      label: GATE.unassignedBlocks(unassigned.length),
      done: false,
      checkbox: false,
      target: links[0].target,
      targets: links.map((link) => link.target),
      links,
      count: unassigned.length,
    });
  }

  const missing: GateTarget[] = [];
  let evidenceTotal = 0;
  draft.experiences.forEach((experience, experienceIndex) => {
    experience.evidence_items.forEach((item, evidenceIndex) => {
      evidenceTotal += 1;
      if (item.source_refs.length === 0) missing.push({ kind: "evidence", experienceIndex, evidenceIndex });
    });
  });
  if (missing.length > 0) {
    items.push({
      kind: "missing-spans",
      key: "missing-spans",
      label: GATE.missingSpans(missing.length),
      done: false,
      checkbox: false,
      target: missing[0],
      targets: missing,
      count: missing.length,
    });
  }

  if (evidenceTotal === 0) {
    items.push({ kind: "no-evidence", key: "no-evidence", label: GATE.nothingToIndex, done: false, checkbox: false, target: { kind: "none" }, count: 1 });
  }

  const uncovered = fieldErrors.filter((error) => !COVERED_CODES.has(error.code));
  const stale = uncovered.filter(isStaleVersionError);
  const fixable = uncovered.filter((error) => !isStaleVersionError(error));
  stale.forEach((error, index) => {
    items.push({
      kind: "field-error",
      key: `field-error-stale-${index}-${error.code}`,
      label: GATE.staleVersion,
      done: false,
      checkbox: false,
      target: { kind: "reload" },
      stale: true,
      count: 1,
    });
  });
  if (fixable.length === 1) {
    const [error] = fixable;
    items.push({
      kind: "field-error",
      key: `field-error-${error.path}-${error.code}`,
      label: error.message,
      done: false,
      checkbox: false,
      target: targetForPath(error.path),
      count: 1,
    });
  } else if (fixable.length > 1) {
    // Two or more errors read as one line with a link per error (F3), so the gate keeps one line per kind.
    const links = fixable.map((error) => ({ label: error.message, target: targetForPath(error.path) }));
    items.push({
      kind: "field-errors",
      key: "field-errors",
      label: GATE.fieldErrors(fixable.length),
      done: false,
      checkbox: false,
      target: links[0].target,
      targets: links.map((link) => link.target),
      links,
      count: fixable.length,
    });
  }

  const remaining = items.filter((item) => !item.done).reduce((total, item) => total + item.count, 0);
  const state: GateButtonState = remaining > 0 ? "locked" : dirty ? "save-and-approve" : "approve";
  const label = state === "locked" ? GATE.approveLocked(remaining) : state === "save-and-approve" ? GATE.saveAndApprove : GATE.approve;
  return {
    items,
    warnings: warnings.map((text) => ({ text, blockIds: warningBlockIds(text, blocks) })),
    remaining,
    button: { state, label },
    footer: GATE.footer(nextVersionNumber(detail?.source.latest_approved_version_number)),
    unassignedBlockIds: unassigned,
  };
}

/** Where the review stands: blockers first, then experiences not yet checked against their source (design D1). */
export type ReviewState = "blocked" | "unchecked" | "ready";

export interface ReviewProgress {
  state: ReviewState;
  /** Experiences not yet marked checked. */
  unchecked: number;
  /** Resolved blockers plus checked experiences, over all blockers plus all experiences, as 0–100. */
  percent: number;
  done: number;
  total: number;
  /** Whether pressing Approve must first ask "Approve without checking N experiences?". */
  confirmBeforeApprove: boolean;
}

/**
 * Combines the gate with the checked tally. The pill and bar turn green only in `ready`; with no blockers but unchecked
 * experiences the gate stays neutral and Approve asks first. A stale gate (`approved` button never reached) is blocked.
 */
/** The one status line for a review state: amber while blocked, plain while unchecked, green when ready. */
export function reviewHeadline(progress: Pick<ReviewProgress, "state" | "unchecked">, remaining: number) {
  if (progress.state === "blocked") return { tone: "amber" as const, text: GATE.left(remaining) };
  if (progress.state === "unchecked") return { tone: "neutral" as const, text: GATE.nothingBlocks(progress.unchecked) };
  return { tone: "green" as const, text: GATE.readyToApprove };
}

export function reviewProgress(gate: Pick<ApprovalGate, "items" | "remaining">, tally: { checked: number; total: number }): ReviewProgress {
  const blockerTotal = gate.items.reduce((sum, item) => sum + item.count, 0);
  const unchecked = Math.max(0, tally.total - tally.checked);
  const total = blockerTotal + tally.total;
  const done = blockerTotal - gate.remaining + Math.min(tally.checked, tally.total);
  const state: ReviewState = gate.remaining > 0 ? "blocked" : unchecked > 0 ? "unchecked" : "ready";
  return {
    state,
    unchecked,
    percent: total === 0 ? 100 : Math.round((done / total) * 100),
    done,
    total,
    confirmBeforeApprove: state === "unchecked",
  };
}
