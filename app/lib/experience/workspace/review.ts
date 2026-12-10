import { orderedBlocks } from "./gate";
import type { HighlightRange } from "./selection";
import type { CanonicalRevision, DraftFieldError, ExperienceEntry, SourceBlock, SourceSpan } from "./types";

/** Stable key for one span of one evidence item, used for highlights, scroll targets and emphasis. */
export function evidenceSpanKey(experienceIndex: number, evidenceIndex: number, spanIndex: number) {
  return `ev:${experienceIndex}:${evidenceIndex}:${spanIndex}`;
}

/** Every evidence span of the draft grouped by block, so the document pane can mark each one. */
export function evidenceHighlights(draft: CanonicalRevision | null): Map<string, HighlightRange[]> {
  const byBlock = new Map<string, HighlightRange[]>();
  draft?.experiences.forEach((experience, experienceIndex) => {
    experience.evidence_items.forEach((item, evidenceIndex) => {
      item.source_refs.forEach((span, spanIndex) => {
        const list = byBlock.get(span.block_id) ?? [];
        list.push({ key: evidenceSpanKey(experienceIndex, evidenceIndex, spanIndex), start: span.start, end: span.end });
        byBlock.set(span.block_id, list);
      });
    });
  });
  return byBlock;
}

/** 1-based position of each block in document order ("block N", "bN"). */
export function blockNumbers(blocks: readonly SourceBlock[]): Map<string, number> {
  return new Map(orderedBlocks(blocks).map((block, index) => [block.block_id, index + 1]));
}

/** The block number of the first span, for "from source, block N" captions, or null when nothing is referenced. */
export function firstBlockNumber(spans: readonly SourceSpan[], numbers: ReadonlyMap<string, number>): number | null {
  for (const span of spans) {
    const number = numbers.get(span.block_id);
    if (number !== undefined) return number;
  }
  return null;
}

export interface EvidenceTarget {
  experienceIndex: number;
  evidenceIndex: number;
  /** "Experience title · kind · (no span)" */
  label: string;
  hasSpan: boolean;
}

/** A short name for an experience in pickers: its title, else its type, else its position. */
export function experienceLabel(experience: CanonicalRevision["experiences"][number], experienceIndex: number) {
  const title = experience.title.value?.trim();
  if (title) return title;
  if (experience.type === "general-experience") return "General experience";
  if (experience.type === "education") return "Education";
  return `Experience ${experienceIndex + 1}`;
}

/** Evidence items the span popover can attach to, with items lacking a span first, each group in draft order. */
export function evidenceTargets(draft: CanonicalRevision | null, noSpanLabel = "(no span)"): EvidenceTarget[] {
  if (!draft) return [];
  const targets: EvidenceTarget[] = [];
  draft.experiences.forEach((experience, experienceIndex) => {
    const title = experienceLabel(experience, experienceIndex);
    experience.evidence_items.forEach((item, evidenceIndex) => {
      const hasSpan = item.source_refs.length > 0;
      const summary = item.summary.trim();
      const parts = [title, item.kind, summary ? truncate(summary, 60) : null, hasSpan ? null : noSpanLabel].filter(Boolean);
      targets.push({ experienceIndex, evidenceIndex, label: parts.join(" · "), hasSpan });
    });
  });
  return [...targets.filter((target) => !target.hasSpan), ...targets.filter((target) => target.hasSpan)];
}

/** Server field errors that belong to one evidence item (`experiences.X.evidence_items.Y…`). */
export function evidenceErrors(errors: readonly DraftFieldError[], experienceIndex: number, evidenceIndex: number) {
  const prefix = `experiences.${experienceIndex}.evidence_items.${evidenceIndex}`;
  return errors.filter((error) => error.path === prefix || error.path.startsWith(`${prefix}.`));
}

/** Server field errors on an experience's own fields, excluding those of its evidence items. */
export function experienceErrors(errors: readonly DraftFieldError[], experienceIndex: number) {
  const prefix = `experiences.${experienceIndex}`;
  return errors.filter(
    (error) => (error.path === prefix || error.path.startsWith(`${prefix}.`)) && !error.path.startsWith(`${prefix}.evidence_items.`),
  );
}

/** A short excerpt of a span's text for span chips. */
export function spanExcerpt(blockText: string | undefined, span: SourceSpan, max = 48): string {
  if (blockText === undefined) return "";
  return truncate(blockText.slice(span.start, span.end).replace(/\s+/g, " ").trim(), max);
}

function truncate(text: string, max: number) {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

/** The experience and evidence an `ev:` span key points at, or null for any other key (such as a citation). */
export function parseEvidenceSpanKey(key: string): { experienceIndex: number; evidenceIndex: number; spanIndex: number } | null {
  const match = /^ev:(\d+):(\d+):(\d+)$/.exec(key);
  return match ? { experienceIndex: Number(match[1]), evidenceIndex: Number(match[2]), spanIndex: Number(match[3]) } : null;
}

/** Lower case, letters and digits only, single spaces: two texts that differ only in case, spacing or punctuation match. */
export function normaliseForComparison(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** Whether an evidence summary just repeats its single span's text, so the rail can show it once. */
export function summaryRepeatsSpan(summary: string, spans: readonly SourceSpan[], blockText: (blockId: string) => string | undefined): boolean {
  if (spans.length !== 1) return false;
  const [span] = spans;
  const text = blockText(span.block_id)?.slice(span.start, span.end);
  if (!text) return false;
  const a = normaliseForComparison(summary);
  return a.length > 0 && a === normaliseForComparison(text);
}

/** "Project · 4 evidence · 1 needs a span · 2 errors": a collapsed card's one-line summary. */
export function railCardSummary(experience: ExperienceEntry, errorCount: number, typeLabel: string): string {
  const missing = experience.evidence_items.filter((item) => item.source_refs.length === 0).length;
  return [
    typeLabel,
    `${experience.evidence_items.length} evidence`,
    missing > 0 ? `${missing} ${missing === 1 ? "needs" : "need"} a span` : null,
    errorCount > 0 ? `${errorCount} error${errorCount === 1 ? "" : "s"}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** The card review opens on: the first with an open gate target (a missing span or an error), else the first. */
export function initialOpenCard(draft: CanonicalRevision | null, errors: readonly DraftFieldError[]): number | null {
  if (!draft || draft.experiences.length === 0) return null;
  const index = draft.experiences.findIndex(
    (experience, experienceIndex) =>
      experience.evidence_items.some((item) => item.source_refs.length === 0) || experienceErrors(errors, experienceIndex).length > 0,
  );
  return index >= 0 ? index : 0;
}
