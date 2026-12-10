"use client";

import { forwardRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { orderedBlocks } from "@/app/lib/experience/workspace/gate";
import { REVIEW } from "@/app/lib/experience/workspace/copy";
import { segmentBlock, type HighlightRange } from "@/app/lib/experience/workspace/selection";
import type { BlockDispositionKind, SourceBlock } from "@/app/lib/experience/workspace/types";
import { Pill } from "../../_components/ui";

/** Draft-only actions on blocks nothing cites. Absent on read-only views. */
export interface BlockActions {
  /** Opens the "Add to …" chooser anchored to the pressed button. */
  onAddTo: (blockId: string, anchor: HTMLElement) => void;
  onExclude: (blockId: string) => void;
  onUndoExclusion: (blockId: string) => void;
}

/** DOM id of a block's "Add to …" button, where focus returns when the chooser closes. */
export function addToButtonId(blockId: string) {
  return `add-to-${blockId.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
}

// cobalt-on-wash keeps 4.5:1 on the dark sand wash of unassigned rows (5.6:1), where plain cobalt is 4.2:1.
const ACTION_CLASS = "rounded-control px-1.5 py-0.5 text-label-md font-semibold text-cobalt-on-wash hover:bg-subtle hover:underline";

export const CITATION_KEY = "citation";

/** DOM id of the first highlighted segment of a span key, used for scroll-to-span. */
export function spanAnchorId(key: string) {
  return `span-${key.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
}

export function blockAnchorId(blockId: string) {
  return `block-${blockId.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
}

/**
 * The retained source blocks in order. Each block's text sits alone inside `[data-block-text]` with
 * `white-space: pre-wrap`; highlights are `<mark>` elements whose concatenated text is exactly `block.text`, so DOM
 * selection offsets equal span offsets. Labels and pills sit outside that element.
 */
const DocumentPane = forwardRef<
  HTMLDivElement,
  {
    blocks: readonly SourceBlock[];
    highlights: ReadonlyMap<string, HighlightRange[]>;
    unassigned?: ReadonlySet<string>;
    /** Blocks the draft marks `structural` or `excluded`; shown muted with their disposition named. */
    dispositions?: ReadonlyMap<string, BlockDispositionKind>;
    actions?: BlockActions;
    emphasised?: string | null;
    title?: string;
    toolbar?: ReactNode;
    onPointerSelect?: () => void;
    /** Read-only views: blocks nothing references, which Fit Check will never search. Shown muted and marked. */
    unsearchable?: ReadonlySet<string>;
    /** Makes evidence highlights focusable buttons that reveal their evidence card (design D4). */
    onRevealSpan?: (key: string) => void;
    /** Arrow keys between highlights: shows the highlight's card without taking focus from the document (F15). */
    onPreviewSpan?: (key: string) => void;
    /** The accessible description of a highlight, e.g. "Evidence: Built the ingestion pipeline". */
    describeSpan?: (key: string) => string | null;
    /** Read-only views: cited text reads plain with a dotted underline until a card or a citation points at it. */
    quiet?: boolean;
  }
>(function DocumentPane(
  { blocks, highlights, unassigned, dispositions, actions, emphasised, title = REVIEW.documentTitle, toolbar, onPointerSelect, unsearchable, onRevealSpan, onPreviewSpan, describeSpan, quiet = false },
  ref,
) {
  const ordered = orderedBlocks(blocks);
  // Highlights are one tab stop (F15): only the active one is in the tab order, arrows move between them.
  const [activeMark, setActiveMark] = useState<string | null>(null);
  const markIds: string[] = [];
  if (onRevealSpan) {
    for (const block of ordered) {
      for (const segment of segmentBlock(block.text, highlights.get(block.block_id) ?? [])) {
        if (segment.keys.some((key) => key !== CITATION_KEY)) markIds.push(`${block.block_id}:${segment.start}`);
      }
    }
  }
  const tabStop = activeMark && markIds.includes(activeMark) ? activeMark : (markIds[0] ?? null);
  const moveMark = (event: KeyboardEvent, from: string) => {
    const index = markIds.indexOf(from);
    const target =
      event.key === "ArrowDown" || event.key === "ArrowRight"
        ? markIds[index + 1]
        : event.key === "ArrowUp" || event.key === "ArrowLeft"
          ? markIds[index - 1]
          : event.key === "Home"
            ? markIds[0]
            : event.key === "End"
              ? markIds.at(-1)
              : undefined;
    if (event.key.startsWith("Arrow") || event.key === "Home" || event.key === "End") event.preventDefault();
    if (!target) return;
    const element = document.querySelector<HTMLElement>(`[data-mark-id="${CSS.escape(target)}"]`);
    if (!element) return;
    setActiveMark(target);
    element.focus();
    const key = element.dataset.evidenceKey;
    if (key) onPreviewSpan?.(key);
  };
  // While a citation is shown, it is the one passage in focus: other highlights step back.
  const showsCitation = [...highlights.values()].some((ranges) => ranges.some((range) => range.key === CITATION_KEY));
  return (
    <section aria-labelledby="document-pane-title" className="min-w-0 rounded-panel border border-hairline bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline px-4 py-3">
        <h2 id="document-pane-title" className="font-heading text-title-sm text-ink">
          {title}
        </h2>
        {toolbar}
      </div>
      <div
        ref={ref}
        tabIndex={-1}
        onMouseUp={onPointerSelect}
        onKeyUp={(event) => {
          if (event.shiftKey && onPointerSelect) onPointerSelect();
        }}
        className="divide-y divide-hairline focus:outline-none"
      >
        {ordered.map((block, index) => {
          const label = `Paragraph ${index + 1}`;
          const isUnassigned = unassigned?.has(block.block_id) ?? false;
          const isUnsearchable = unsearchable?.has(block.block_id) ?? false;
          const disposition = dispositions?.get(block.block_id) ?? null;
          const resolvable = isUnassigned || disposition !== null;
          const segments = segmentBlock(block.text, highlights.get(block.block_id) ?? []);
          const anchored = new Set<string>();
          // Evidence summaries describe their highlights from outside the block text, so selection offsets stay exact (F1).
          const descriptions: { id: string; text: string }[] = [];
          return (
            <div
              key={block.block_id}
              id={blockAnchorId(block.block_id)}
              tabIndex={-1}
              data-block-id={block.block_id}
              data-block-state={isUnassigned ? "unassigned" : isUnsearchable ? "unsearchable" : (disposition ?? undefined)}
              className={`grid scroll-mt-24 grid-cols-[2.5rem_minmax(0,1fr)] gap-2 px-3 py-3 focus:outline-2 focus:-outline-offset-2 focus:outline-cobalt sm:px-4 ${
                isUnassigned ? "bg-sand-wash" : disposition || isUnsearchable ? "bg-subtle" : ""
              }`}
            >
              {/* Unassigned rows ring their number in sand (F28), a second cue beside the wash and the pill. */}
              <div className="select-none pt-0.5" aria-hidden>
                <span
                  className={`inline-grid min-w-6 place-items-center rounded-full px-1 text-label-md tabular-nums ${
                    isUnassigned ? "border border-sand-edge font-semibold text-sand-label" : "text-ink-secondary"
                  }`}
                >
                  {index + 1}
                </span>
              </div>
              <div className="min-w-0">
                {isUnsearchable && !resolvable && (
                  <div className="mb-1 select-none">
                    <Pill>{REVIEW.notSearchable}</Pill>
                  </div>
                )}
                {resolvable && (
                  <div className="mb-1 flex select-none flex-wrap items-center gap-1.5">
                    {isUnassigned ? <Pill tone="sand">{REVIEW.unassigned}</Pill> : <Pill>{disposition === "structural" ? REVIEW.structural : REVIEW.excluded}</Pill>}
                    {actions && (
                      <>
                        {/* Headings and layout are not evidence: they offer Exclude only (F19). */}
                        {disposition !== "structural" && (
                          <button
                            type="button"
                            id={addToButtonId(block.block_id)}
                            className={ACTION_CLASS}
                            aria-label={`${REVIEW.addTo} ${label}`}
                            onClick={(event) => actions.onAddTo(block.block_id, event.currentTarget)}
                          >
                            {REVIEW.addTo}
                          </button>
                        )}
                        {disposition === "excluded" ? (
                          <button type="button" className={ACTION_CLASS} aria-label={`${REVIEW.undoExclusion} for ${label}`} onClick={() => actions.onUndoExclusion(block.block_id)}>
                            {REVIEW.undoExclusion}
                          </button>
                        ) : disposition === null || disposition === "structural" ? (
                          <button type="button" className={ACTION_CLASS} aria-label={`${REVIEW.exclude} ${label}`} onClick={() => actions.onExclude(block.block_id)}>
                            {REVIEW.exclude}
                          </button>
                        ) : null}
                      </>
                    )}
                  </div>
                )}
                <span className="sr-only">{label}: </span>
                <div
                  data-block-id={block.block_id}
                  data-block-text
                  className={`whitespace-pre-wrap break-words text-body-lg ${(disposition && !isUnassigned) || isUnsearchable ? "text-ink-muted" : "text-ink"}`}
                >
                  {segments.map((segment) => {
                    if (segment.keys.length === 0) return <span key={segment.start}>{segment.text}</span>;
                    const anchors = segment.keys.filter((key) => !anchored.has(key));
                    anchors.forEach((key) => anchored.add(key));
                    const isCitation = segment.keys.includes(CITATION_KEY);
                    const isEmphasised = !isCitation && (emphasised ? segment.keys.includes(emphasised) : false);
                    const evidenceKey = segment.keys.find((key) => key !== CITATION_KEY) ?? null;
                    const revealable = Boolean(onRevealSpan && evidenceKey);
                    const name = revealable && evidenceKey ? describeSpan?.(evidenceKey) : null;
                    const markId = `${block.block_id}:${segment.start}`;
                    // The highlight keeps the file's own words as its name; the evidence summary is its description (F1).
                    const descriptionId = name ? `mark-desc-${markId}` : undefined;
                    if (descriptionId && name) descriptions.push({ id: descriptionId, text: name });
                    // In a quiet (approved) view nearly every paragraph is cited, so a full wash would mark nothing (re-critique F2).
                    const look = isCitation
                      ? "border-b-[3px] border-cobalt bg-evidence-wash font-medium text-ink"
                      : showsCitation
                        ? "border-b border-hairline-strong bg-transparent text-ink-secondary"
                        : quiet && !isEmphasised
                          ? "border-b-2 border-dotted border-cobalt bg-transparent text-ink hover:bg-evidence-wash"
                          : "border-b-2 border-evidence-border bg-evidence-wash text-evidence-text";
                    return (
                      <mark
                        key={segment.start}
                        id={anchors[0] ? spanAnchorId(anchors[0]) : undefined}
                        data-span-keys={segment.keys.join(" ")}
                        data-citation={isCitation || undefined}
                        data-mark-id={revealable ? markId : undefined}
                        data-evidence-key={revealable && evidenceKey ? evidenceKey : undefined}
                        role={revealable ? "button" : undefined}
                        tabIndex={revealable ? (markId === tabStop ? 0 : -1) : undefined}
                        onFocus={revealable ? () => setActiveMark(markId) : undefined}
                        aria-describedby={descriptionId}
                        onClick={
                          revealable && evidenceKey
                            ? () => {
                                // A drag that selects text inside a highlight is a selection, not a click.
                                if (window.getSelection()?.isCollapsed === false) return;
                                onRevealSpan?.(evidenceKey);
                              }
                            : undefined
                        }
                        onKeyDown={
                          revealable && evidenceKey
                            ? (event) => {
                                if (event.key === "Enter" || event.key === " ") {
                                  event.preventDefault();
                                  onRevealSpan?.(evidenceKey);
                                } else {
                                  moveMark(event, markId);
                                }
                              }
                            : undefined
                        }
                        className={`scroll-mt-24 rounded-sm [box-decoration-break:clone] ${look} ${
                          isEmphasised ? "outline-2 outline-cobalt" : ""
                        } ${revealable ? "cursor-pointer focus-visible:outline-2 focus-visible:outline-cobalt" : ""}`}
                      >
                        {segment.text}
                      </mark>
                    );
                  })}
                </div>
                {descriptions.length > 0 && (
                  <div hidden>
                    {descriptions.map((description) => (
                      <span key={description.id} id={description.id}>
                        {description.text}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
});

export default DocumentPane;
