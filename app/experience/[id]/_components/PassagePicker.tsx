"use client";

import { Dialog } from "@base-ui/react/dialog";
import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import { ChevronIcon, CloseIcon } from "@/app/components/icons";
import { PICKER } from "@/app/lib/experience/workspace/copy";
import { orderedBlocks } from "@/app/lib/experience/workspace/gate";
import { passageSpan, splitSentences, type Sentence } from "@/app/lib/experience/workspace/passages";
import type { SourceBlock, SourceSpan } from "@/app/lib/experience/workspace/types";
import { Button } from "../../_components/ui";

export interface PassagePickerState {
  /** What the passage is for, e.g. the evidence summary; shown as the dialog's description. */
  itemLabel: string;
  initialBlockId: string | null;
  /** The control that opened the picker: focus returns here. */
  returnFocus: HTMLElement | null;
}

type Row = { kind: "block"; block: SourceBlock; number: number; sentences: Sentence[] } | { kind: "sentence"; block: SourceBlock; number: number; sentence: Sentence; index: number };

const rowId = (row: Row) => (row.kind === "block" ? `passage-${row.block.block_id}` : `passage-${row.block.block_id}-${row.index}`);

/**
 * "Choose passage" (design D3, F3): the keyboard and touch way to attach a source passage. A tree of paragraphs, each
 * expandable into its sentences. Up/Down move, Home/End jump, Right expands or enters a paragraph, Left collapses or
 * returns to it, Enter or Space attaches the focused paragraph or sentence, and the filter narrows paragraphs by text.
 * It opens on the most likely paragraph. Escape or Cancel closes with the draft unchanged and focus back on the
 * control that opened it.
 */
export default function PassagePicker({
  state,
  blocks,
  onPick,
  onClose,
}: {
  state: PassagePickerState;
  blocks: readonly SourceBlock[];
  onPick: (span: SourceSpan) => void;
  onClose: () => void;
}) {
  const ordered = useMemo(() => orderedBlocks(blocks).filter((block) => block.text.trim().length > 0), [blocks]);
  const numbers = useMemo(() => new Map(orderedBlocks(blocks).map((block, index) => [block.block_id, index + 1])), [blocks]);
  const [filter, setFilter] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [activeId, setActiveId] = useState(() => {
    const initial = ordered.find((block) => block.block_id === state.initialBlockId) ?? ordered[0];
    return initial ? `passage-${initial.block_id}` : "";
  });
  const treeRef = useRef<HTMLDivElement>(null);

  const rows = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    const list: Row[] = [];
    for (const block of ordered) {
      const number = numbers.get(block.block_id) ?? 0;
      if (needle && !block.text.toLowerCase().includes(needle) && !`${PICKER.paragraph(number)}`.toLowerCase().includes(needle)) continue;
      const sentences = splitSentences(block.text);
      list.push({ kind: "block", block, number, sentences });
      if (expanded.has(block.block_id) && sentences.length > 1) {
        sentences.forEach((sentence, index) => list.push({ kind: "sentence", block, number, sentence, index }));
      }
    }
    return list;
  }, [ordered, numbers, filter, expanded]);

  const activeIndex = Math.max(0, rows.findIndex((row) => rowId(row) === activeId));
  const active = rows[activeIndex] ?? null;

  const focusRow = (row: Row | undefined) => {
    if (!row) return;
    setActiveId(rowId(row));
    requestAnimationFrame(() => document.getElementById(rowId(row))?.scrollIntoView({ block: "nearest" }));
  };
  const toggle = (blockId: string, open: boolean) =>
    setExpanded((current) => {
      const next = new Set(current);
      if (open) next.add(blockId);
      else next.delete(blockId);
      return next;
    });
  const pick = (row: Row) => onPick(row.kind === "block" ? passageSpan(row.block) : passageSpan(row.block, row.sentence));

  const onTreeKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!active) return;
    const expandable = active.kind === "block" && active.sentences.length > 1;
    const isOpen = active.kind === "block" && expanded.has(active.block.block_id);
    let handled = true;
    switch (event.key) {
      case "ArrowDown":
        focusRow(rows[activeIndex + 1]);
        break;
      case "ArrowUp":
        focusRow(rows[activeIndex - 1]);
        break;
      case "Home":
        focusRow(rows[0]);
        break;
      case "End":
        focusRow(rows.at(-1));
        break;
      case "ArrowRight":
        if (expandable && !isOpen) toggle(active.block.block_id, true);
        else if (expandable && isOpen) focusRow(rows[activeIndex + 1]);
        break;
      case "ArrowLeft":
        if (active.kind === "sentence") focusRow(rows.find((row) => row.kind === "block" && row.block.block_id === active.block.block_id));
        else if (isOpen) toggle(active.block.block_id, false);
        break;
      case "Enter":
      case " ":
        pick(active);
        break;
      default:
        handled = false;
    }
    if (handled) event.preventDefault();
  };

  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-40 bg-ink/30" />
        <Dialog.Popup
          initialFocus={treeRef}
          finalFocus={state.returnFocus ? { current: state.returnFocus } : true}
          className="fixed top-1/2 left-1/2 z-50 flex max-h-[min(40rem,calc(100dvh-2rem))] w-[min(40rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 flex-col rounded-panel border border-hairline bg-raised shadow-raised outline-none"
        >
          <div className="flex items-start gap-3 border-b border-hairline p-4">
            <div className="min-w-0 flex-1">
              <Dialog.Title className="font-heading text-title-sm text-ink">{PICKER.title}</Dialog.Title>
              <Dialog.Description className="mt-0.5 truncate text-body-sm text-ink-secondary">{PICKER.description(state.itemLabel)}</Dialog.Description>
            </div>
            <Dialog.Close aria-label={PICKER.cancel} className="grid size-9 shrink-0 place-items-center rounded-control text-ink-secondary hover:bg-subtle hover:text-ink">
              <CloseIcon size={14} />
            </Dialog.Close>
          </div>
          <div className="border-b border-hairline px-4 py-3">
            <label className="block text-label-md text-ink-secondary" htmlFor="passage-filter">
              {PICKER.filter}
            </label>
            <input
              id="passage-filter"
              type="search"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown") {
                  event.preventDefault();
                  focusRow(rows[0]);
                  treeRef.current?.focus();
                }
              }}
              className="mt-1 w-full rounded-control border border-hairline bg-card px-3 py-1.5 text-body-md text-ink focus:border-cobalt focus:outline-none"
            />
            <p className="mt-1 text-body-sm text-ink-muted pointer-coarse:hidden">{PICKER.keys}</p>
          </div>
          <div
            ref={treeRef}
            role="tree"
            aria-label={PICKER.treeLabel}
            tabIndex={0}
            aria-activedescendant={active ? rowId(active) : undefined}
            onKeyDown={onTreeKeyDown}
            className="min-h-0 flex-1 overflow-auto p-2 outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-inset"
          >
            {rows.length === 0 && <p className="p-3 text-body-md text-ink-secondary">{PICKER.noMatch}</p>}
            {rows.map((row) => {
              const id = rowId(row);
              const isActive = active !== null && rowId(active) === id;
              const expandable = row.kind === "block" && row.sentences.length > 1;
              const open = row.kind === "block" && expanded.has(row.block.block_id);
              return (
                <div
                  key={id}
                  id={id}
                  role="treeitem"
                  aria-level={row.kind === "block" ? 1 : 2}
                  aria-selected={isActive}
                  aria-expanded={expandable ? open : undefined}
                  aria-label={row.kind === "block" ? `${PICKER.paragraph(row.number)}: ${row.block.text}` : `${PICKER.sentence(row.index + 1)}: ${row.sentence.text}`}
                  onClick={() => pick(row)}
                  onMouseMove={() => !isActive && setActiveId(id)}
                  className={`flex cursor-pointer items-start gap-2 rounded-control px-2 py-2 ${row.kind === "sentence" ? "ml-7" : ""} ${
                    isActive ? "bg-evidence-wash ring-1 ring-evidence-border" : "hover:bg-subtle"
                  }`}
                >
                  {row.kind === "block" ? (
                    expandable ? (
                      <button
                        type="button"
                        tabIndex={-1}
                        aria-hidden
                        onClick={(event) => {
                          event.stopPropagation();
                          toggle(row.block.block_id, !open);
                          setActiveId(id);
                        }}
                        className="relative hit-44 mt-0.5 grid size-5 shrink-0 place-items-center rounded-control text-ink-secondary hover:bg-card hover:text-ink"
                      >
                        <ChevronIcon size={14} className={`transition-transform motion-reduce:transition-none ${open ? "rotate-90" : ""}`} />
                      </button>
                    ) : (
                      <span className="size-5 shrink-0" aria-hidden />
                    )
                  ) : null}
                  <span className="min-w-0 flex-1">
                    <span className="block text-label-md text-ink-secondary">
                      {row.kind === "block" ? PICKER.paragraph(row.number) : PICKER.sentence(row.index + 1)}
                    </span>
                    <span className={`block text-body-md text-ink text-pretty ${row.kind === "block" && !isActive ? "line-clamp-2" : ""}`}>
                      {row.kind === "block" ? row.block.text : row.sentence.text}
                    </span>
                  </span>
                </div>
              );
            })}
          </div>
          <div className="flex items-center justify-end gap-2 border-t border-hairline p-3">
            <Button variant="secondary" onClick={onClose}>
              {PICKER.cancel}
            </Button>
            <Button variant="primary" disabled={!active} onClick={() => active && pick(active)}>
              {active?.kind === "sentence" ? PICKER.attachSentence : PICKER.attachParagraph}
            </Button>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
