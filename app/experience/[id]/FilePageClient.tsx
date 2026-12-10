"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { useLeaveGuard, type LeaveChoice } from "@/app/components/LeaveGuardProvider";
import { useNotice } from "@/app/components/NoticeProvider";
import { useWorkspaceSummary } from "@/app/components/WorkspaceSummaryProvider";
import { PAGE_COLUMN, PAGE_CONTAINER } from "@/app/components/PageShell";
import { ArrowIcon, BoltIcon, CloseIcon } from "@/app/components/icons";
import { autostartKey } from "@/app/lib/experience/uploadUi";
import { postNewVersion } from "@/app/lib/experience/workspace/newVersion";
import { likelyBlockId } from "@/app/lib/experience/workspace/passages";
import { browserStorage, findRecentCheck } from "@/app/lib/jdFit/recentChecks";
import { parseCiteParam, quoteFromBlocks, resolveCitation, type CitationResolution } from "@/app/lib/experience/workspace/citation";
import {
  ACTION_LABELS,
  CITATION,
  DELETE_CONFIRM,
  INDEXING,
  LEAVE_GUARD,
  NOTICES,
  PROCESSING,
  REVIEW,
  SKIP,
  REVIEW_GUIDANCE,
  DROP_ZONE,
  NEW_VERSION,
  editApprovedNote,
  fileTypeLabel,
  formatFileSize,
  formatTimestamp,
  indexingProgress,
  type ActionId,
  REVIEW_TABS,
  SEARCHABLE_PANEL,
} from "@/app/lib/experience/workspace/copy";
import { blockLabels, buildApprovalGate, experienceSpans, reviewProgress, type GateTarget } from "@/app/lib/experience/workspace/gate";
import { blockDispositions, suggestedExperienceIndex, type BlockAssignment } from "@/app/lib/experience/workspace/blockResolution";
import {
  blockNumbers as numberBlocks,
  evidenceHighlights,
  evidenceSpanKey,
  evidenceTargets,
  experienceLabel,
  initialOpenCard,
  parseEvidenceSpanKey,
} from "@/app/lib/experience/workspace/review";
import { experienceTypeLabel } from "@/app/lib/experience/workspace/labels";
import { describeRevisions, versionForRevision } from "@/app/lib/experience/workspace/revisionLabels";
import { rangeToSpan } from "@/app/lib/experience/workspace/selection";
import { canInspectJson, toStageView, type StageAction } from "@/app/lib/experience/workspace/stage";
import {
  readApiErrorMessage,
  type AcceptedRevisionExport,
  type CanonicalRevision,
  type SourceDetail,
  type SourceSpan,
} from "@/app/lib/experience/workspace/types";
import ConfirmInline from "../_components/ConfirmInline";
import type { OverflowItem } from "../_components/OverflowMenu";
import { IN_PROGRESS_STATUSES, usePolling } from "../_components/usePolling";
import { useStageTransitions } from "../_components/useStageTransitions";
import { Button, ButtonLink, Disclosure, Hint, Pill } from "../_components/ui";
import AcceptedJsonPanel from "./_components/AcceptedJsonPanel";
import ApprovalGate, { ApproveBar, HeaderApprove } from "./_components/ApprovalGate";
import ConflictPanel from "./_components/ConflictPanel";
import DocumentPane, { CITATION_KEY, blockAnchorId, spanAnchorId } from "./_components/DocumentPane";
import { evidenceAnchorId } from "./_components/EvidenceCard";
import ExperienceRail, { cardTitle, experienceAnchorId, type RemovedExperience } from "./_components/ExperienceRail";
import FailureInset from "./_components/FailureInset";
import PassagePicker, { type PassagePickerState } from "./_components/PassagePicker";
import SpanPopover, { type PopoverState, type SpanTarget } from "./_components/SpanPopover";
import BlockAssignPopover, { type BlockAssignState } from "./_components/BlockAssignPopover";
import PhoneTabs from "./_components/PhoneTabs";
import StageHeader from "./_components/StageHeader";
import { useApprovedView } from "./_hooks/useApprovedView";
import { useDraftEditor, type UndoToken } from "./_hooks/useDraftEditor";
import { useIndexSequence } from "./_hooks/useIndexSequence";
import { useCheckedMarks, useRailCollapse } from "./_hooks/useReviewRail";
import { useStageRunner } from "./_hooks/useStageRunner";

type Confirming = null | "delete" | "retry-delete";
type ReviewTab = "document" | "experiences" | "checklist";
const REVIEW_TAB_IDS: readonly ReviewTab[] = ["document", "experiences", "checklist"];
/** The read-only approved view below `lg`: experiences first, the document a tab away (F11). */
type ReadTab = "experiences" | "document";
const READ_TAB_IDS: readonly ReadTab[] = ["experiences", "document"];

/** Runs after the next paint, once a tab switch or card expansion has rendered the target. */
function afterRender(callback: () => void) {
  requestAnimationFrame(() => requestAnimationFrame(callback));
}
type EvidenceRef = { experienceIndex: number; evidenceIndex: number };

const INDEX_ACTIONS: ReadonlySet<ActionId> = new Set(["index-now", "continue-indexing", "retry-index"]);

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function scrollToId(id: string) {
  const element = document.getElementById(id);
  element?.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "center" });
  return element;
}

/**
 * The file page: one stage header with a single primary action, the processing chain, the explicit index
 * sequence, the review workspace for drafts and the in-page delete confirmation. Every request uses the existing
 * `/api/experiences` routes and bodies.
 */
export default function FilePageClient({
  sourceId,
  cite,
  rev,
  openReview = false,
  fromCheck = null,
  fromRequirement = null,
}: {
  sourceId: string;
  cite?: string | null;
  rev?: string | null;
  /** `check` and `req` from a Fit Check citation: the stored check names the requirement this passage was cited for. */
  fromCheck?: string | null;
  fromRequirement?: string | null;
  /** `?review=1` from a list row's review action: open the workspace directly when the file has a draft. */
  openReview?: boolean;
}) {
  const router = useRouter();
  const { refresh: refreshSummary } = useWorkspaceSummary();
  const [detail, setDetail] = useState<SourceDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const lastStatus = useRef<string | null>(null);
  const adoptRef = useRef<(detail: SourceDetail | null) => void>(() => {});

  /** Re-reads the detail. Keeps unsaved draft edits, and refreshes the shared summary when the stage changed. */
  const refresh = useCallback(async () => {
    try {
      const response = await fetch(`/api/experiences/${sourceId}`, { cache: "no-store" });
      const data = (await response.json().catch(() => null)) as SourceDetail | null;
      if (!response.ok || !data?.source) {
        throw new Error(readApiErrorMessage(data, "This file could not be loaded."));
      }
      setDetail(data);
      setLoadError(null);
      adoptRef.current(data);
      if (lastStatus.current !== data.source.status) {
        if (lastStatus.current !== null) void refreshSummary();
        lastStatus.current = data.source.status;
      }
      return { detail: data, error: null };
    } catch (error) {
      const message = error instanceof Error ? error.message : "This file could not be loaded.";
      setLoadError(message);
      return { detail: null, error: message };
    } finally {
      setLoading(false);
    }
  }, [sourceId, refreshSummary]);

  const notice = useNotice();
  const editor = useDraftEditor(sourceId, refresh, notice);
  useEffect(() => {
    adoptRef.current = editor.adopt;
  }, [editor.adopt]);

  const runner = useStageRunner(sourceId, refresh);
  const indexing = useIndexSequence(sourceId, refresh, notice);

  // A fresh upload hands over a one-time key. Read it once and remove it, so a reload never starts work again.
  const autostart = useRef<boolean | null>(null);
  useEffect(() => {
    if (autostart.current !== null) return;
    let flagged = false;
    try {
      const key = autostartKey(sourceId);
      flagged = sessionStorage.getItem(key) === "1";
      sessionStorage.removeItem(key);
    } catch {
      flagged = false;
    }
    autostart.current = flagged;
  }, [sourceId]);

  const { runChain } = runner;
  useEffect(() => {
    void Promise.resolve().then(async () => {
      const { detail: loaded } = await refresh();
      if (!autostart.current || !loaded) return;
      autostart.current = false;
      if (loaded.source.status === "uploaded") void runChain("extract");
      else if (loaded.source.status === "extracted") void runChain("parse");
    });
  }, [refresh, runChain]);

  // Follow work running on the server while this page is not itself waiting on a request.
  const serverWorking = Boolean(detail && IN_PROGRESS_STATUSES.has(detail.source.status));
  usePolling(serverWorking && !runner.busy && !indexing.running, refresh);

  // A stage change this page did not cause itself (work started elsewhere, seen by polling) gets one notice.
  const trackedSource = useMemo(() => (detail ? [detail.source] : null), [detail]);
  useStageTransitions(trackedSource, notice, {
    suppress: runner.busy || indexing.running || indexing.stopReason === "indexed",
    linkToFile: false,
  });

  const [reviewing, setReviewing] = useState(openReview);
  // "Searchable now" after this page's own index sequence finished; memory only, so a reload never shows it (D9).
  const [panelDismissed, setPanelDismissed] = useState(false);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  /** "Upload new version" found the file under another source; the error links to it. */
  const [duplicateOf, setDuplicateOf] = useState<{ id: string; name: string } | null>(null);
  // Looked up by id when chosen, so no ref is read while rendering the menu.
  const versionInputId = useId();
  const [exportDoc, setExportDoc] = useState<{ title: string; doc: AcceptedRevisionExport } | null>(null);
  const [confirming, setConfirming] = useState<Confirming>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const source = detail?.source ?? null;
  const effectiveSource = useMemo(() => {
    if (!source) return null;
    if (runner.running) return { ...source, status: runner.running === "extract" ? "extracting" : "parsing" };
    if (indexing.running) return { ...source, status: "indexing" };
    return source;
  }, [source, runner.running, indexing.running]);
  const view = effectiveSource ? toStageView(effectiveSource, detail) : null;
  const revisions = source ? describeRevisions(source, detail) : null;
  const searchablePanel =
    indexing.stopReason === "indexed" && !panelDismissed
      ? (revisions?.searchable?.versionNumber ?? revisions?.latestApproved?.versionNumber ?? null)
      : null;

  const blocks = useMemo(() => detail?.latest_extraction?.blocks ?? [], [detail]);
  const blocksById = useMemo(() => new Map(blocks.map((block) => [block.block_id, block])), [blocks]);
  const labels = useMemo(() => blockLabels(blocks), [blocks]);
  const numbers = useMemo(() => numberBlocks(blocks), [blocks]);

  // ---- Read-only approved view (design Decision 4) ---------------------------------------------------------
  // Approved and indexed pages with no open draft show the latest approved revision from its export.
  const approvedView = useApprovedView(
    sourceId,
    source?.latest_approved_revision_id ?? null,
    Boolean(source && (source.status === "approved" || source.status === "indexed") && detail?.latest_revision?.status !== "draft"),
  );
  const approvedDoc = approvedView.status === "ready" ? approvedView.doc : null;
  const approvedNumbers = useMemo(() => numberBlocks(approvedDoc?.source_blocks ?? []), [approvedDoc]);
  // Blocks no field of the approved revision references: Fit Check never searches them.
  const unsearchable = useMemo(() => {
    if (!approvedDoc) return new Set<string>();
    const referenced = new Set(approvedDoc.revision.experiences.flatMap(experienceSpans).map((span) => span.block_id));
    return new Set(approvedDoc.source_blocks.map((block) => block.block_id).filter((blockId) => !referenced.has(blockId)));
  }, [approvedDoc]);

  // ---- Citation from a Fit Check report ("Open in source") -------------------------------------------------
  const citeTarget = useMemo(() => parseCiteParam(cite, rev), [cite, rev]);
  const [citeQuote, setCiteQuote] = useState<{ quote: string | null; done: boolean }>({ quote: null, done: false });
  useEffect(() => {
    if (!citeTarget) return;
    let cancelled = false;
    void (async () => {
      let quote: string | null = null;
      if (citeTarget.revisionId) {
        try {
          const response = await fetch(`/api/experiences/${sourceId}/revisions/${citeTarget.revisionId}/export`);
          const data = (await response.json().catch(() => null)) as AcceptedRevisionExport | null;
          if (response.ok && data?.source_blocks) quote = quoteFromBlocks(data.source_blocks, citeTarget.span);
        } catch {
          quote = null;
        }
      }
      if (!cancelled) setCiteQuote({ quote, done: true });
    })();
    return () => {
      cancelled = true;
    };
  }, [citeTarget, sourceId]);
  // A citation resolves against the blocks the user sees: the approved export when the read-only view shows it.
  const citationBlocks = approvedDoc?.source_blocks ?? blocks;
  // What the passage was cited for, read from the check stored in this browser; the URL carries ids only (D3).
  const [citedFor, setCitedFor] = useState<string | null>(null);
  useEffect(() => {
    if (!fromCheck || !fromRequirement) return;
    const check = findRecentCheck(browserStorage(), fromCheck);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- storage is only readable after hydration
    setCitedFor(check?.report.requirements.find((requirement) => requirement.requirement_id === fromRequirement)?.text ?? null);
  }, [fromCheck, fromRequirement]);
  const citation: CitationResolution | null =
    citeTarget && citeQuote.done && detail ? resolveCitation(citationBlocks, citeTarget, citeQuote.quote) : null;

  const approvedHighlights = useMemo(() => {
    const map = evidenceHighlights(approvedDoc?.revision ?? null);
    if (approvedDoc && citation?.kind === "highlight") {
      const list = map.get(citation.span.block_id) ?? [];
      map.set(citation.span.block_id, [...list, { key: CITATION_KEY, start: citation.span.start, end: citation.span.end }]);
    }
    return map;
  }, [approvedDoc, citation]);

  // ---- Review workspace ------------------------------------------------------------------------------------
  const draft = editor.draft;
  const hasDraft = Boolean(draft && detail?.latest_revision?.status === "draft");
  const showReview = Boolean(view && hasDraft && (reviewing || view.primary?.id !== "start-review"));

  // ---- Leave guard for unsaved edits (design Decision 5) ---------------------------------------------------
  const { register, intercept, pending: leavePending, pendingReason, resolve: resolveLeave } = useLeaveGuard();
  const dirtyRef = useRef(false);
  const indexingRef = useRef(false);
  useEffect(() => {
    indexingRef.current = indexing.running;
  }, [indexing.running]);
  const saveRef = useRef(editor.save);
  useEffect(() => {
    dirtyRef.current = editor.dirty;
  }, [editor.dirty]);
  useEffect(() => {
    saveRef.current = editor.save;
  }, [editor.save]);
  // One blocker covers both reasons: unsaved edits (with save) and a running index (Stay or Leave only).
  useEffect(
    () =>
      register({
        isDirty: () => dirtyRef.current || indexingRef.current,
        reason: () => (dirtyRef.current ? "unsaved" : "indexing"),
        save: async () => (await saveRef.current()) !== null,
      }),
    [register],
  );

  // Browser-level exits (close, reload, a typed URL) get the browser's own prompt while the draft is dirty. A leave
  // the user already chose in the in-page confirmation is not asked again, even when it unloads the document.
  const leaving = useRef(false);
  const guardExits = editor.dirty || indexing.running;
  useEffect(() => {
    if (!guardExits) return;
    const warn = (event: BeforeUnloadEvent) => {
      if (leaving.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [guardExits]);

  // The back button: while dirty, a duplicate history entry sits on top of this page, so Back first lands here,
  // where the guard can ask. Leaving goes two steps back. A clean draft only forgets the entry; it is not popped,
  // which would race a navigation started in the same tick.
  const sentinel = useRef(false);
  useEffect(() => {
    if (editor.dirty && !sentinel.current) {
      window.history.pushState(window.history.state, "", window.location.href);
      sentinel.current = true;
    } else if (!editor.dirty) {
      sentinel.current = false;
    }
  }, [editor.dirty]);
  useEffect(() => {
    const onPopState = () => {
      if (!sentinel.current) return;
      if (intercept({ kind: "back" })) window.history.pushState(window.history.state, "", window.location.href);
      else sentinel.current = false;
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [intercept]);

  const [leaveSaving, setLeaveSaving] = useState(false);
  const chooseLeave = async (choice: LeaveChoice) => {
    leaving.current = choice !== "stay";
    if (choice !== "save") {
      await resolveLeave(choice);
      // A history traversal unloads asynchronously; if the page is still here afterwards, exits must ask again.
      if (choice === "leave") window.setTimeout(() => (leaving.current = false), 1500);
      return;
    }
    setLeaveSaving(true);
    try {
      await resolveLeave("save");
    } finally {
      setLeaveSaving(false);
      // A failed save keeps the user here, so browser-level exits must ask again.
      leaving.current = !dirtyRef.current;
    }
  };

  const highlights = useMemo(() => {
    const map = evidenceHighlights(showReview ? draft : null);
    if (citation?.kind === "highlight") {
      const list = map.get(citation.span.block_id) ?? [];
      map.set(citation.span.block_id, [...list, { key: CITATION_KEY, start: citation.span.start, end: citation.span.end }]);
    }
    return map;
  }, [draft, showReview, citation]);

  const gate = useMemo(
    () => (draft && detail ? buildApprovalGate(draft, detail, editor.fieldErrors, editor.dirty) : null),
    [draft, detail, editor.fieldErrors, editor.dirty],
  );
  const unassigned = useMemo(() => new Set(gate?.unassignedBlockIds ?? []), [gate]);

  // ---- Rail cards, checked marks and narrow-screen tabs (design D4) ----------------------------------------
  const railCollapse = useRailCollapse(
    draft?.revision.revision_id ?? null,
    initialOpenCard(draft, editor.fieldErrors),
    draft?.experiences.length ?? 0,
  );
  const checks = useCheckedMarks(draft);

  // ---- Approve, asking first while experiences are unchecked (design D1, F1) ----------------------------------
  const [confirmApprove, setConfirmApprove] = useState(false);
  const review = gate ? reviewProgress(gate, checks.tally) : null;
  if (confirmApprove && review && !review.confirmBeforeApprove) setConfirmApprove(false);
  const requestApprove = () => {
    if (!gate || gate.button.state === "locked") return;
    if (review?.confirmBeforeApprove) {
      setConfirmApprove(true);
      // From the sticky header the gate may be far above: bring its confirmation into view (it takes focus itself).
      afterRender(() => document.querySelector("[data-gate-confirm]")?.scrollIntoView({ block: "center" }));
    } else void editor.approve();
  };
  const confirmApproveAnyway = () => {
    setConfirmApprove(false);
    void editor.approve();
  };

  // Cmd/Ctrl+S saves the draft and Cmd/Ctrl+Enter approves, through the same gate and confirmation (F15).
  const shortcuts = useRef({ save: () => {}, approve: () => {} });
  useEffect(() => {
    shortcuts.current = {
      save: () => {
        if (!editor.dirty || editor.phase !== null) return;
        // Commit a field being typed in first, then save what it committed.
        (document.activeElement as HTMLElement | null)?.blur();
        afterRender(() => void editor.save());
      },
      // While "Approve without checking?" is open only its own button confirms, so a repeated press can't skip it (F4).
      approve: () => {
        if (!confirmApprove) requestApprove();
      },
    };
  });
  useEffect(() => {
    if (!showReview) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey || event.defaultPrevented) return;
      if (event.key.toLowerCase() === "s") {
        event.preventDefault();
        shortcuts.current.save();
      } else if (event.key === "Enter") {
        event.preventDefault();
        shortcuts.current.approve();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showReview]);
  const [tab, setTab] = useState<ReviewTab>("document");
  const [readTab, setReadTab] = useState<ReadTab>("experiences");
  const approvedCollapse = useRailCollapse(approvedDoc?.revision.revision.revision_id ?? null, 0, approvedDoc?.revision.experiences.length ?? 0);
  const dispositions = useMemo(() => (draft ? blockDispositions(draft) : new Map()), [draft]);
  const [assign, setAssign] = useState<BlockAssignState | null>(null);
  const targets = useMemo(() => evidenceTargets(draft, REVIEW.noSpan), [draft]);
  const newItemTargets = useMemo(
    () =>
      (draft?.experiences ?? []).map((experience, experienceIndex) => ({
        experienceIndex,
        label: `${experienceLabel(experience, experienceIndex)} · ${experienceTypeLabel(experience.type)}`,
      })),
    [draft],
  );

  const documentRef = useRef<HTMLDivElement>(null);
  const lastRange = useRef<Range | null>(null);
  const [popover, setPopover] = useState<PopoverState | null>(null);
  const [selecting, setSelecting] = useState<EvidenceRef | null>(null);
  const [emphasised, setEmphasised] = useState<string | null>(null);
  const [selectionHint, setSelectionHint] = useState<string | null>(null);

  // Touch screens (F31): a selection inside the document shows a floating "Attach to …" bar just under it.
  const [touchBar, setTouchBar] = useState<{ top: number; left: number } | null>(null);

  // Remember the last selection inside the document so the keyboard "Attach selection" control can use it.
  useEffect(() => {
    if (!showReview) return;
    const coarse = window.matchMedia("(pointer: coarse)");
    const place = () => {
      const selection = window.getSelection();
      const range = selection && selection.rangeCount > 0 && !selection.isCollapsed ? selection.getRangeAt(0) : null;
      if (!coarse.matches || !range || !documentRef.current?.contains(range.commonAncestorContainer)) {
        setTouchBar(null);
        return;
      }
      const rect = range.getBoundingClientRect();
      const barSpace = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--approve-bar-height")) || 0;
      setTouchBar({
        top: Math.max(64, Math.min(rect.bottom + 8, window.innerHeight - barSpace - 56)),
        left: Math.max(8, Math.min(rect.left, window.innerWidth - 232)),
      });
    };
    const onChange = () => {
      const selection = window.getSelection();
      if (selection && selection.rangeCount > 0 && !selection.isCollapsed) {
        const range = selection.getRangeAt(0);
        if (documentRef.current?.contains(range.commonAncestorContainer)) lastRange.current = range.cloneRange();
      }
      place();
    };
    document.addEventListener("selectionchange", onChange);
    window.addEventListener("scroll", place, { passive: true });
    return () => {
      document.removeEventListener("selectionchange", onChange);
      window.removeEventListener("scroll", place);
    };
  }, [showReview]);

  const openPopoverFor = (range: Range | null, fromControl: boolean) => {
    const container = documentRef.current;
    if (!container || !range || range.collapsed) {
      if (fromControl) setSelectionHint(REVIEW.selectFirst);
      return;
    }
    const result = rangeToSpan(container, range, (blockId) => blocksById.get(blockId)?.text);
    const anchor = range.getBoundingClientRect();
    if (result.ok) {
      setSelectionHint(null);
      setPopover({ kind: "attach", span: result.span, text: result.text, blockLabel: labels.get(result.span.block_id) ?? "block", anchor });
    } else if (result.reason === "cross-block") {
      setPopover({ kind: "cross-block", anchor });
    } else if (fromControl) {
      setSelectionHint(REVIEW.selectFirst);
    }
  };

  // A new selection while a popover is open replaces it: the press that starts the selection closes the old popover
  // through Base UI's outside-press, and the release opens the next one from the new range.
  const onPointerSelect = () => {
    if (!showReview) return;
    requestAnimationFrame(() => {
      const selection = window.getSelection();
      if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return;
      openPopoverFor(selection.getRangeAt(0), false);
    });
  };

  const closePopover = () => {
    setPopover(null);
    documentRef.current?.focus({ preventScroll: true });
  };

  const addSpan = (target: SpanTarget, span: SourceSpan) => {
    if ("newItem" in target) {
      const block = blocksById.get(span.block_id);
      if (!block) return;
      const evidenceIndex = draft?.experiences[target.experienceIndex]?.evidence_items.length ?? 0;
      editor.addEvidenceFromSpan(block, span, {
        experienceIndex: target.experienceIndex,
        kind: target.newItem.kind,
        attribution: "unspecified",
        activity_status: "unspecified",
      });
      setEmphasised(evidenceSpanKey(target.experienceIndex, evidenceIndex, 0));
    } else {
      const item = draft?.experiences[target.experienceIndex]?.evidence_items[target.evidenceIndex];
      editor.addEvidenceSpan(target.experienceIndex, target.evidenceIndex, span);
      setEmphasised(evidenceSpanKey(target.experienceIndex, target.evidenceIndex, item?.source_refs.length ?? 0));
    }
    setSelecting(null);
    setPopover(null);
    lastRange.current = null;
    window.getSelection()?.removeAllRanges();
    documentRef.current?.focus({ preventScroll: true });
  };

  /** "Source: bN" in either rail: emphasise the span and scroll to it, or to its block when the span is not drawn. */
  const showSpanIn = (revision: CanonicalRevision | null) => (experienceIndex: number, evidenceIndex: number, spanIndex: number) => {
    const key = evidenceSpanKey(experienceIndex, evidenceIndex, spanIndex);
    setEmphasised(key);
    setTab("document");
    setReadTab("document");
    afterRender(() => {
      if (!scrollToId(spanAnchorId(key))) {
        const span = revision?.experiences[experienceIndex]?.evidence_items[evidenceIndex]?.source_refs[spanIndex];
        if (span) scrollToId(blockAnchorId(span.block_id));
      }
    });
  };
  const showSpan = showSpanIn(draft);

  /** The paragraph an item's passage is most likely in: what it cites, else the best word overlap (F26). */
  const likelyFor = (experienceIndex: number, evidenceIndex: number) => {
    const item = draft?.experiences[experienceIndex]?.evidence_items[evidenceIndex];
    if (!item) return null;
    return likelyBlockId(item, blocks, { unassigned, disposed: new Set(dispositions.keys()) });
  };

  const selectFromSource = (experienceIndex: number, evidenceIndex: number) => {
    setTab("document");
    setSelecting({ experienceIndex, evidenceIndex });
    setSelectionHint(REVIEW.selectionHint);
    const likely = likelyFor(experienceIndex, evidenceIndex);
    afterRender(() => {
      const target = likely ? document.getElementById(blockAnchorId(likely)) : null;
      (target ?? documentRef.current)?.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: target ? "center" : "start" });
      documentRef.current?.focus({ preventScroll: true });
    });
  };

  // ---- "Choose passage": the keyboard way to attach a span (design D3, F3) --------------------------------------
  const [picker, setPicker] = useState<(PassagePickerState & { target: EvidenceRef }) | null>(null);
  const choosePassage = (experienceIndex: number, evidenceIndex: number, trigger: HTMLElement) => {
    const item = draft?.experiences[experienceIndex]?.evidence_items[evidenceIndex];
    setPicker({
      target: { experienceIndex, evidenceIndex },
      itemLabel: item?.summary || "this evidence item",
      initialBlockId: likelyFor(experienceIndex, evidenceIndex),
      returnFocus: trigger,
    });
  };
  const pickPassage = (span: SourceSpan) => {
    if (!picker) return;
    const item = draft?.experiences[picker.target.experienceIndex]?.evidence_items[picker.target.evidenceIndex];
    editor.addEvidenceSpan(picker.target.experienceIndex, picker.target.evidenceIndex, span);
    setEmphasised(evidenceSpanKey(picker.target.experienceIndex, picker.target.evidenceIndex, item?.source_refs.length ?? 0));
    setSelecting(null);
    setPicker(null);
  };

  /** "Add to …" on a block opens the chooser anchored to that button. */
  const openAssign = (blockId: string, anchor: HTMLElement) => {
    if (!draft) return;
    setAssign({
      blockId,
      blockLabel: labels.get(blockId) ?? "block",
      text: blocksById.get(blockId)?.text ?? "",
      anchor,
      suggestedExperienceIndex: suggestedExperienceIndex(draft, blocks, blockId),
    });
  };

  const closeAssign = () => {
    const anchor = assign?.anchor;
    setAssign(null);
    if (anchor?.isConnected) anchor.focus({ preventScroll: true });
    else documentRef.current?.focus({ preventScroll: true });
  };

  const addFromBlock = (assignment: BlockAssignment) => {
    const block = assign ? blocksById.get(assign.blockId) : undefined;
    if (!block || !draft) return;
    const evidenceIndex = draft.experiences[assignment.experienceIndex]?.evidence_items.length ?? 0;
    editor.addEvidenceFromBlock(block, assignment);
    setEmphasised(evidenceSpanKey(assignment.experienceIndex, evidenceIndex, 0));
    setAssign(null);
    // The block's buttons disappear once it is cited, so focus moves to the document.
    documentRef.current?.focus({ preventScroll: true });
  };

  /** Local removals are reported with an Undo action that lives as long as the notice. */
  const offerUndo = (text: string, token: UndoToken | null) => {
    if (token) notice.success(text, { action: { label: NOTICES.undo, onClick: token.restore } });
  };

  // Removed experiences stay in the rail as "Removed … · Undo" until the draft is saved or reloaded (design D4, F4).
  const [removed, setRemoved] = useState<{ revision: string | null; entries: Array<RemovedExperience & { token: UndoToken }> }>({ revision: null, entries: [] });
  const revisionKey = draft ? `${draft.revision.revision_id}:${draft.revision.draft_version}` : null;
  if (removed.entries.length > 0 && (removed.revision !== revisionKey || !editor.dirty)) setRemoved({ revision: revisionKey, entries: [] });
  const removeExperience = (experienceIndex: number) => {
    const experience = draft?.experiences[experienceIndex];
    const token = editor.removeExperience(experienceIndex);
    if (!experience || !token) return;
    const entry = { id: `${experienceIndex}-${Date.now()}`, title: cardTitle(experience), index: experienceIndex, token };
    setRemoved((current) => ({
      revision: revisionKey,
      // Placeholders after the removed card move up with the cards they sit before.
      entries: [...current.entries.map((other) => (other.index > experienceIndex ? { ...other, index: other.index - 1 } : other)), entry],
    }));
  };
  const undoRemoval = (id: string) => {
    const entry = removed.entries.find((candidate) => candidate.id === id);
    if (!entry) return;
    entry.token.restore(entry.index);
    setRemoved((current) => ({
      ...current,
      entries: current.entries
        .filter((candidate) => candidate.id !== id)
        .map((other) => (other.index >= entry.index ? { ...other, index: other.index + 1 } : other)),
    }));
    afterRender(() => document.getElementById(experienceAnchorId(entry.index))?.focus({ preventScroll: true }));
  };

  /** Gate and rail links: open the tab and card that hold the target, then scroll to it and focus it. */
  const jumpTo = (target: GateTarget) => {
    const focusAfter = (id: string) =>
      afterRender(() => {
        const element = scrollToId(id);
        element?.focus({ preventScroll: true });
      });
    if (target.kind === "evidence" || target.kind === "experience") {
      setTab("experiences");
      railCollapse.expand(target.experienceIndex);
      focusAfter(
        target.kind === "evidence" ? evidenceAnchorId(target.experienceIndex, target.evidenceIndex) : experienceAnchorId(target.experienceIndex),
      );
    } else if (target.kind === "block") {
      setTab("document");
      focusAfter(blockAnchorId(target.blockId));
    } else if (target.kind === "acknowledgement") {
      setTab("checklist");
    }
  };

  /** "Keep reviewing": close the confirmation and open the first experience nobody has checked yet. */
  const keepReviewing = () => {
    setConfirmApprove(false);
    const index = checks.firstUnchecked();
    if (index !== null) jumpTo({ kind: "experience", experienceIndex: index });
  };

  /** A highlight in the document: reveal the evidence card that cites it and emphasise the span. */
  const revealSpan = (key: string) => {
    const parsed = parseEvidenceSpanKey(key);
    if (!parsed) return;
    setEmphasised(key);
    jumpTo({ kind: "evidence", experienceIndex: parsed.experienceIndex, evidenceIndex: parsed.evidenceIndex });
  };
  /** Arrow keys between highlights: open and show the card beside the document, leaving focus on the highlight. */
  const previewSpan = (key: string) => {
    const parsed = parseEvidenceSpanKey(key);
    if (!parsed) return;
    setEmphasised(key);
    if (!window.matchMedia("(min-width: 1024px)").matches) return;
    railCollapse.expand(parsed.experienceIndex);
    afterRender(() =>
      document
        .getElementById(evidenceAnchorId(parsed.experienceIndex, parsed.evidenceIndex))
        ?.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "nearest" }),
    );
  };

  /** Skip links (F15): jump past the document to the experiences or the checklist. */
  const skipTo = (target: "experiences" | "checklist") => {
    setTab(target);
    afterRender(() => {
      const panel = document.getElementById(`review-panel-${target}`);
      // The rail's first card toggle, or the checklist panel itself (focusable with tabIndex -1).
      const first = target === "experiences" ? panel?.querySelector<HTMLElement>("button[aria-expanded]") : null;
      (first ?? panel)?.focus();
    });
  };

  const describeSpanIn = (revision: CanonicalRevision | null) => (key: string) => {
    const parsed = parseEvidenceSpanKey(key);
    const summary = parsed ? revision?.experiences[parsed.experienceIndex]?.evidence_items[parsed.evidenceIndex]?.summary : null;
    return summary ? `Evidence: ${summary}` : null;
  };

  // A different draft revision starts with no emphasised span.
  const draftRevisionId = draft?.revision.revision_id ?? null;
  useEffect(() => {
    void Promise.resolve().then(() => setEmphasised(null));
  }, [draftRevisionId]);

  // Bring the document into view when the user starts reviewing.
  useEffect(() => {
    if (reviewing) requestAnimationFrame(() => documentRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }, [reviewing]);

  // Scroll to a resolved citation once the document renders.
  const scrolledCitation = useRef(false);
  useEffect(() => {
    if (citation?.kind !== "highlight" || scrolledCitation.current) return;
    scrolledCitation.current = true;
    // "Open in source" lands on the passage: below lg that is the Document tab of either view.
    setTab("document");
    setReadTab("document");
    requestAnimationFrame(() => scrollToId(spanAnchorId(CITATION_KEY)));
  }, [citation]);

  // ---- Lifecycle actions -----------------------------------------------------------------------------------
  const latestApprovedId = source?.latest_approved_revision_id ?? null;

  const loadExport = async (revisionId: string | null | undefined) => {
    if (!revisionId) return;
    setActionBusy("inspect-json");
    setActionError(null);
    try {
      const response = await fetch(`/api/experiences/${sourceId}/revisions/${revisionId}/export`);
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        setActionError(readApiErrorMessage(data, "The accepted JSON could not be loaded."));
        return;
      }
      const number = versionForRevision(revisionId, detail?.approved_versions)?.version_number;
      setExportDoc({ title: number ? `Version ${number} · accepted JSON` : "Accepted JSON", doc: data as AcceptedRevisionExport });
    } catch {
      setActionError("The accepted JSON could not be loaded. Check your connection and try again.");
    } finally {
      setActionBusy(null);
    }
  };

  // ---- "Technical details": the accepted JSON at the end of the rail (F12) ---------------------------------------
  const technicalDetails =
    source && canInspectJson(source) ? (
      <div className="mt-4">
        <Disclosure title={REVIEW.technicalDetails} className="bg-card">
          {exportDoc ? (
            <AcceptedJsonPanel title={exportDoc.title} exportDoc={exportDoc.doc} onClose={() => setExportDoc(null)} />
          ) : (
            <Button busy={actionBusy === "inspect-json"} onClick={() => void loadExport(source.latest_approved_revision_id ?? source.active_revision_id)}>
              {REVIEW.showAcceptedJson}
            </Button>
          )}
        </Disclosure>
      </div>
    ) : null;

  /** "Edit · starts draft for version N+1": a new draft from the latest approved revision. The searchable version is unchanged. */
  const createDraftFromApproved = async () => {
    setActionBusy("edit-approved");
    setActionError(null);
    try {
      const response = await fetch(`/api/experiences/${sourceId}/draft-from-approved`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(latestApprovedId ? { approved_revision_id: latestApprovedId } : {}),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        setActionError(readApiErrorMessage(data, "A new draft could not be created."));
        return;
      }
      setExportDoc(null);
      setReviewing(true);
      await refresh();
      void refreshSummary();
      notice.success(NOTICES.draftCreated((revisions?.latestApproved?.versionNumber ?? 0) + 1));
    } catch {
      setActionError("A new draft could not be created. Check your connection and try again.");
    } finally {
      setActionBusy(null);
    }
  };

  /** "Upload new version" (design D2): swap this source's file, then restart extract and parse here. */
  const uploadVersion = async (file: File) => {
    setActionBusy("upload-version");
    setActionError(null);
    setDuplicateOf(null);
    try {
      const result = await postNewVersion(sourceId, file);
      if (!result.ok) {
        setActionError(result.message);
        setDuplicateOf(result.duplicate);
        return;
      }
      setExportDoc(null);
      setReviewing(false);
      await refresh();
      void refreshSummary();
      void runChain("extract");
    } finally {
      setActionBusy(null);
    }
  };

  const remove = async () => {
    setActionBusy("delete");
    setDeleteError(null);
    try {
      const response = await fetch(`/api/experiences/${sourceId}`, { method: "DELETE" });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        setDeleteError(readApiErrorMessage(data, "The file could not be deleted."));
        return;
      }
      setConfirming(null);
      if (data?.status === "cleanup-pending") {
        await refresh();
        void refreshSummary();
        notice.info(NOTICES.deletedPending(source?.file_name ?? "the file"));
        return;
      }
      await refreshSummary();
      // The notice provider lives in the root layout, so this notice is still showing on the list.
      notice.success(NOTICES.deleted(source?.file_name ?? "the file"));
      router.push("/experience");
    } catch {
      setDeleteError("The file could not be deleted. Check your connection and try again.");
    } finally {
      setActionBusy(null);
    }
  };

  const busy = runner.busy || indexing.running || Boolean(actionBusy) || editor.phase !== null;

  const runAction = (id: ActionId) => {
    setActionError(null);
    switch (id) {
      case "start-processing":
        void runner.runChain("extract");
        break;
      case "continue-processing":
        void runner.runChain(source?.status === "extracted" ? "parse" : "extract");
        break;
      case "retry-extract":
        void runner.runChain("extract");
        break;
      case "retry-parse":
      case "reparse":
        void runner.runChain("parse");
        break;
      case "start-review":
      case "continue-review":
        setReviewing(true);
        break;
      case "index-now":
      case "continue-indexing":
      case "retry-index":
        // Only ever reached from a click: approval and page loads never index.
        void indexing.runIndexSequence(latestApprovedId);
        break;
      case "edit-approved":
        void createDraftFromApproved();
        break;
      case "inspect-json":
        void loadExport(latestApprovedId ?? source?.active_revision_id);
        break;
      case "upload-version":
        (document.getElementById(versionInputId) as HTMLInputElement | null)?.click();
        break;
      case "delete":
        setDeleteError(null);
        setConfirming("delete");
        break;
      case "retry-delete":
        setDeleteError(null);
        setConfirming("retry-delete");
        break;
      default:
        break;
    }
  };

  // ---- Render ----------------------------------------------------------------------------------------------
  if (!detail || !source || !view || !effectiveSource) {
    return (
      <main className={`${PAGE_CONTAINER} py-8`}>
        <div className={PAGE_COLUMN}>
        {loading ? (
          <p className="rounded-panel border border-hairline bg-card p-6 text-body-md text-ink-secondary">Loading this file…</p>
        ) : (
          <div role="alert" className="rounded-panel border border-red-border bg-red-wash p-5">
            <p className="text-body-md text-ink">{loadError ?? "This file could not be loaded."}</p>
            <div className="mt-3 flex gap-2">
              <Button onClick={() => void refresh()}>Try again</Button>
              <ButtonLink href="/experience" variant="ghost">
                Back to Experience
              </ButtonLink>
            </div>
          </div>
        )}
        </div>
      </main>
    );
  }

  const indexDisabled = indexing.refreshRequired;
  const editVisible = source.status === "indexed" && view.overflow.some((item) => item.id === "edit-approved");
  const overflow: OverflowItem[] = view.overflow
    .filter((item) => !(editVisible && item.id === "edit-approved"))
    .map((item) => {
      if (item.id === "download-original") {
        return { id: item.id, label: item.label, href: `/api/experiences/${sourceId}/file`, download: true };
      }
      return {
        id: item.id,
        label: item.label,
        destructive: item.id === "delete",
        disabled: busy || (item.id === "reparse" && runner.busy),
        onSelect: () => runAction(item.id),
      };
    });

  const renderPrimary = (action: StageAction | null) => {
    if (runner.running) {
      return (
        <Button variant="primary" busy>
          {runner.running === "extract" ? "Extracting…" : "Parsing…"}
        </Button>
      );
    }
    if (indexing.running) {
      return (
        <Button variant="primary" busy>
          <BoltIcon size={16} />
          Indexing…
        </Button>
      );
    }
    if (showReview) {
      const saving = editor.phase === "saving";
      return (
        // Secondary on purpose: Approve is the only primary control in review (design D4).
        <Button
          variant="secondary"
          onClick={() => void editor.save()}
          busy={saving}
          disabled={!saving && (!editor.dirty || busy)}
          aria-keyshortcuts="Meta+S Control+S"
          title={SKIP.saveHint}
        >
          {saving ? REVIEW.saving : REVIEW.saveDraft}
        </Button>
      );
    }
    if (!action) return null;
    const disabled = busy || (INDEX_ACTIONS.has(action.id) && indexDisabled);
    return (
      <Button variant="primary" onClick={() => runAction(action.id)} disabled={disabled}>
        {INDEX_ACTIONS.has(action.id) && <BoltIcon size={16} />}
        {action.label}
      </Button>
    );
  };

  const secondary = (() => {
    if (view.secondary?.id === "upload-different") {
      return (
        <ButtonLink href="/experience" variant="secondary">
          {ACTION_LABELS["upload-different"]}
        </ButtonLink>
      );
    }
    if (editVisible) {
      return (
        <>
          {/* Tooltips are visual only, so the same note is the button's description for assistive technology. */}
          <span id="edit-approved-note" className="sr-only">
            {editApprovedNote((revisions?.latestApproved?.versionNumber ?? 0) + 1)}
          </span>
          <Hint label={editApprovedNote((revisions?.latestApproved?.versionNumber ?? 0) + 1)}>
            <Button
              onClick={() => runAction("edit-approved")}
              busy={actionBusy === "edit-approved"}
              disabled={busy}
              aria-describedby="edit-approved-note"
            >
              {actionBusy === "edit-approved" ? "Creating draft…" : ACTION_LABELS["edit-approved"]}
            </Button>
          </Hint>
        </>
      );
    }
    return null;
  })();

  const failedStep = view.steps.find((step) => step.state === "failed");
  const processing = runner.running || source.status === "extracting" || source.status === "parsing";
  // One sentence at most: the stage helper, or the instruction for work this page itself is doing. A failure is
  // stated once, by the inset below the header, so the header adds no sentence of its own.
  const guidance = showReview
    ? REVIEW_GUIDANCE
    : indexing.running
      ? INDEXING.keepOpen
      : view.tone === "failed"
        ? ""
        : approvedDoc && unsearchable.size > 0
          ? [view.helper, REVIEW.notSearchableFact(unsearchable.size)].filter(Boolean).join(" ")
          : view.helper;

  // Type, size and one dated fact. The searchable version is added only when the label does not already name a version.
  const metaParts = [
    fileTypeLabel(source.file_type, source.file_name),
    formatFileSize(source.file_size),
    revisions?.searchable && !/version \d/i.test(view.label) ? `Searchable: ${revisions.searchable.label.toLowerCase()}` : null,
    view.metaFact ?? (source.created_at ? `Uploaded ${formatTimestamp(source.created_at)}` : null),
  ].filter(Boolean);

  const progress = indexing.progress;
  const headerDetail = (
    <div className="mt-3 space-y-2 empty:hidden">
      {processing && (
        <div className="rounded-control bg-evidence-wash p-3 text-body-md text-evidence-text">
          <p className="font-semibold">{effectiveSource.status === "parsing" ? PROCESSING.parsing : PROCESSING.extracting}</p>
        </div>
      )}
      {(indexing.running || (progress && indexing.stopReason !== "indexed")) && (
        <div className="rounded-control bg-evidence-wash p-3 text-body-md text-evidence-text">
          <p className="font-semibold">
            {progress ? indexingProgress(progress.prepared_chunks, progress.total_chunks) : INDEXING.starting}
          </p>
          {progress && progress.total_chunks > 0 && (
            <div
              className="mt-2 h-1.5 overflow-hidden rounded-full bg-card"
              role="progressbar"
              aria-label={INDEXING.progressLabel}
              aria-valuemin={0}
              aria-valuemax={progress.total_chunks}
              aria-valuenow={progress.prepared_chunks}
            >
              <div className="h-full rounded-full bg-cobalt" style={{ width: `${Math.round((progress.prepared_chunks / progress.total_chunks) * 100)}%` }} />
            </div>
          )}
        </div>
      )}
      {indexing.stopReason === "no-progress" && <p className="text-body-md text-amber-text">{INDEXING.stalled}</p>}
      {indexing.error && (
        <p role="alert" className="text-body-md text-red">
          {indexing.error}
        </p>
      )}
      {runner.notice && <p className="text-body-md text-ink-secondary">{runner.notice}</p>}
      {source.status !== "failed" &&
        (["extract", "parse"] as const).map((stage) =>
          runner.errors[stage] ? (
            <p key={stage} role="alert" className="text-body-md text-red">
              {runner.errors[stage]}
            </p>
          ) : null,
        )}
      {actionError && (
        <p role="alert" className="text-body-md text-red">
          {actionError}
          {duplicateOf && (
            <>
              {" "}
              <Link href={`/experience/${duplicateOf.id}`} className="font-semibold text-cobalt hover:underline">
                {NEW_VERSION.openDuplicate}
              </Link>
            </>
          )}
        </p>
      )}
      {actionBusy === "upload-version" && <p className="text-body-md text-ink-secondary">{NEW_VERSION.uploading}</p>}
      <input
        id={versionInputId}
        type="file"
        accept={DROP_ZONE.accept}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void uploadVersion(file);
        }}
      />
    </div>
  );

  const stale = indexing.conflict?.code === "index-candidate-stale";
  const conflictLatest = revisions?.latestApproved?.versionNumber ?? null;
  const conflictNotIndexed = indexing.conflict
    ? versionForRevision(indexing.conflict.attemptedRevisionId, detail.approved_versions)?.version_number ?? null
    : null;

  return (
    <main className={`${PAGE_CONTAINER} py-8`}>
      {/* Pages without a wide workspace keep the shared heading column; review and approved views use the full container. */}
      <div className={showReview || citation || approvedView.status !== "idle" ? "" : PAGE_COLUMN}>
      <p aria-live="polite" className="sr-only">
        {view.label}
      </p>

      <StageHeader
        fileName={source.file_name}
        meta={metaParts.join(" · ")}
        view={view}
        label={view.label}
        guidance={guidance}
        detail={headerDetail}
        primary={renderPrimary(view.primary)}
        secondary={secondary}
        status={
          showReview ? (
            editor.dirty ? (
              <Pill tone="amber">{REVIEW.unsaved}</Pill>
            ) : editor.savedVersion !== null ? (
              <Pill tone="green">{REVIEW.saved}</Pill>
            ) : null
          ) : null
        }
        overflow={overflow}
        approve={showReview && gate ? <HeaderApprove gate={gate} busy={busy} phase={editor.phase} onApprove={requestApprove} /> : undefined}
        compact={showReview}
      />

      {view.tone === "failed" && failedStep && !runner.busy && (
        <FailureInset message={source.failure?.message ?? ""} code={source.failure?.code} />
      )}

      {indexing.conflict && (
        <ConflictPanel
          stale={stale}
          message={indexing.conflict.message}
          searchable={revisions?.searchable?.versionNumber ?? null}
          latest={conflictLatest}
          notIndexed={conflictNotIndexed}
          refreshRequired={indexing.refreshRequired}
          refreshError={indexing.refreshError}
          canIndexLatest={Boolean(latestApprovedId && source.actions?.includes("index") && latestApprovedId !== indexing.conflict.attemptedRevisionId)}
          busy={busy}
          onIndexLatest={() => {
            indexing.dismissConflict();
            void indexing.runIndexSequence(latestApprovedId);
          }}
          onLookFirst={() => void loadExport(latestApprovedId)}
          onRefresh={() => void indexing.manualRefresh()}
          onDismiss={indexing.dismissConflict}
        />
      )}

      {leavePending && pendingReason === "indexing" ? (
        <div className="mt-4">
          <ConfirmInline
            title={LEAVE_GUARD.indexingTitle}
            body={LEAVE_GUARD.indexingBody}
            confirmLabel={LEAVE_GUARD.indexingLeave}
            cancelLabel={LEAVE_GUARD.stay}
            onConfirm={() => void chooseLeave("leave")}
            onCancel={() => void chooseLeave("stay")}
          />
        </div>
      ) : leavePending ? (
        <div className="mt-4">
          <ConfirmInline
            title={LEAVE_GUARD.title}
            body={LEAVE_GUARD.body}
            confirmLabel={LEAVE_GUARD.leave}
            secondaryLabel={leaveSaving ? LEAVE_GUARD.saving : LEAVE_GUARD.save}
            secondaryBusy={leaveSaving}
            cancelLabel={LEAVE_GUARD.stay}
            order="save-first"
            onConfirm={() => void chooseLeave("leave")}
            onSecondary={() => void chooseLeave("save")}
            onCancel={() => void chooseLeave("stay")}
          />
        </div>
      ) : confirming ? (
        <div className="mt-4">
          <ConfirmInline
            title={confirming === "retry-delete" ? DELETE_CONFIRM.retryTitle : DELETE_CONFIRM.title(source.file_name)}
            body={confirming === "retry-delete" ? DELETE_CONFIRM.retryBody : DELETE_CONFIRM.body}
            confirmLabel={confirming === "retry-delete" ? DELETE_CONFIRM.retryConfirm : DELETE_CONFIRM.confirm}
            cancelLabel={DELETE_CONFIRM.cancel}
            busy={actionBusy === "delete"}
            error={deleteError}
            onConfirm={() => void remove()}
            onCancel={() => {
              setConfirming(null);
              setDeleteError(null);
            }}
          />
        </div>
      ) : null}

      {searchablePanel && (
        <section aria-labelledby="searchable-now-title" className="mt-4 flex flex-wrap items-center gap-3 rounded-panel border border-green-border bg-green-wash p-4">
          <div className="min-w-0 flex-1">
            <h2 id="searchable-now-title" className="font-heading text-title-sm text-ink">
              {SEARCHABLE_PANEL.title}
            </h2>
            <p className="text-body-md text-ink-secondary">{SEARCHABLE_PANEL.body(searchablePanel)}</p>
          </div>
          <ButtonLink href="/" variant="secondary">
            {SEARCHABLE_PANEL.action}
          </ButtonLink>
          <button
            type="button"
            onClick={() => setPanelDismissed(true)}
            aria-label={SEARCHABLE_PANEL.dismiss}
            className="relative hit-44 grid size-8 place-items-center rounded-control text-ink-secondary hover:bg-card hover:text-ink"
          >
            <CloseIcon size={14} />
          </button>
        </section>
      )}

      {citeTarget && (
        <section aria-label={CITATION.citedFor} className="mt-4 flex flex-wrap items-center gap-3 rounded-panel border border-evidence-border bg-evidence-wash px-4 py-3">
          <p className="min-w-0 flex-1 text-body-md text-evidence-text">
            {citedFor ? (
              <>
                <span className="font-semibold">{CITATION.citedFor}:</span> {citedFor}
              </>
            ) : (
              CITATION.highlighted
            )}
          </p>
          <ButtonLink href={fromCheck ? `/?check=${encodeURIComponent(fromCheck)}` : "/"} variant="secondary">
            <ArrowIcon size={14} className="rotate-180" />
            {fromCheck && citedFor ? CITATION.backToReport : CITATION.backToFitCheck}
          </ButtonLink>
        </section>
      )}

      {citation?.kind === "different-version" && (
        <section role="note" className="mt-4 rounded-panel border border-amber-border bg-amber-wash p-4">
          <p className="text-body-md text-ink">{CITATION.differentVersion}</p>
          {citation.quote ? (
            <blockquote className="mt-2 border-l-2 border-amber pl-3 text-body-md whitespace-pre-wrap text-ink">{citation.quote}</blockquote>
          ) : (
            <p className="mt-2 text-body-sm text-ink-muted">The quoted text could not be loaded for this citation.</p>
          )}
        </section>
      )}

      {showReview && draft && gate ? (
        <div className="mt-6 max-lg:pb-28">
          <nav aria-label={SKIP.label} className="flex gap-2">
            {(["experiences", "checklist"] as const).map((target) => (
              <a
                key={target}
                href={`#review-panel-${target}`}
                onClick={(event) => {
                  event.preventDefault();
                  skipTo(target);
                }}
                className="sr-only rounded-control bg-cobalt px-3 py-2 text-label-md font-semibold text-on-cobalt focus:not-sr-only focus:mb-3 focus:inline-block"
              >
                {target === "experiences" ? SKIP.experiences : SKIP.checklist}
              </a>
            ))}
          </nav>
          {/* Below lg the three parts become tabs; gate and rail links switch to the tab that holds their target. */}
          <PhoneTabs
            ids={REVIEW_TAB_IDS}
            labels={REVIEW_TABS}
            label={REVIEW_TABS.label}
            selected={tab}
            prefix="review"
            onSelect={setTab}
            badge={(id) => id === "checklist" && gate.remaining > 0 && <span className="ml-1 tabular-nums">· {gate.remaining}</span>}
          />
          <div className="grid gap-6 lg:grid-cols-12">
            <div
              id="review-panel-document"
              role="tabpanel"
              aria-labelledby="review-tab-document"
              className={`min-w-0 lg:col-span-8 ${tab === "document" ? "" : "max-lg:hidden"}`}
            >
              {selectionHint && (
                <div className="mb-2 flex items-start justify-between gap-2 rounded-control border border-evidence-border bg-evidence-wash px-3 py-2 text-body-md text-evidence-text">
                  <p>{selectionHint}</p>
                  <button
                    type="button"
                    onClick={() => setSelectionHint(null)}
                    aria-label="Dismiss hint"
                    className="relative hit-44 grid size-6 shrink-0 place-items-center rounded-control hover:bg-card"
                  >
                    <CloseIcon size={12} />
                  </button>
                </div>
              )}
              <DocumentPane
                ref={documentRef}
                blocks={blocks}
                highlights={highlights}
                unassigned={unassigned}
                dispositions={dispositions}
                actions={{
                  onAddTo: openAssign,
                  onExclude: (blockId) => editor.setBlockDisposition(blockId, "excluded"),
                  onUndoExclusion: (blockId) => editor.setBlockDisposition(blockId, null),
                }}
                emphasised={emphasised}
                onPointerSelect={onPointerSelect}
                onRevealSpan={revealSpan}
                onPreviewSpan={previewSpan}
                describeSpan={describeSpanIn(draft)}
                toolbar={
                  <div className="flex flex-wrap items-center gap-2">
                    {/* Batch exclude for the rest (F29): shown once two or more paragraphs are unassigned, undone from the notice. */}
                    {gate.unassignedBlockIds.length >= 2 && (
                      <Button
                        variant="ghost"
                        className="min-h-8 px-3 py-1"
                        onClick={() => {
                          const count = gate.unassignedBlockIds.length;
                          offerUndo(NOTICES.excludedMany(count), editor.excludeBlocks(gate.unassignedBlockIds));
                        }}
                      >
                        {REVIEW.excludeAll(gate.unassignedBlockIds.length)}
                      </Button>
                    )}
                    <Button className="min-h-8 px-3 py-1" onClick={() => openPopoverFor(lastRange.current, true)}>
                      {REVIEW.attachSelection}
                    </Button>
                  </div>
                }
              />
            </div>
            {/* Wide screens: gate first, then the rail, both in page flow; only the page scrolls (F2, F3). */}
            <div className="flex min-w-0 flex-col gap-4 lg:col-span-4">
              <div
                id="review-panel-checklist"
                tabIndex={-1}
                role="tabpanel"
                aria-labelledby="review-tab-checklist"
                className={`scroll-mt-40 focus:outline-none ${tab === "checklist" ? "" : "max-lg:hidden"}`}
              >
                <ApprovalGate
                  gate={gate}
                  tally={checks.tally}
                  acknowledgements={draft.review_acknowledgements}
                  phase={editor.phase}
                  blockLabelFor={(blockId) => labels.get(blockId) ?? blockId}
                  onAcknowledge={editor.acknowledge}
                  onJump={jumpTo}
                  onReload={() => void editor.reload()}
                  confirming={confirmApprove}
                  onConfirmApprove={confirmApproveAnyway}
                  onKeepReviewing={keepReviewing}
                />
              </div>
              <div
                id="review-panel-experiences"
                tabIndex={-1}
                role="tabpanel"
                aria-labelledby="review-tab-experiences"
                className={`min-w-0 focus:outline-none ${tab === "experiences" ? "" : "max-lg:hidden"}`}
              >
                <ExperienceRail
                  mode="edit"
                  draft={draft}
                  blocks={blocks}
                  blockNumbers={numbers}
                  fieldErrors={editor.fieldErrors}
                  selecting={selecting}
                  collapse={railCollapse}
                  checks={checks}
                  removed={removed.entries}
                  onUndoRemoval={undoRemoval}
                  handlers={{
                    updateExperience: editor.updateExperience,
                    updateEvidence: editor.updateEvidence,
                    removeEvidence: (experienceIndex, evidenceIndex) =>
                      offerUndo(NOTICES.evidenceRemoved, editor.removeEvidence(experienceIndex, evidenceIndex)),
                    removeEvidenceSpan: (experienceIndex, evidenceIndex, spanIndex) =>
                      offerUndo(NOTICES.spanRemoved, editor.removeEvidenceSpan(experienceIndex, evidenceIndex, spanIndex)),
                    removeExperience,
                    setExperienceType: editor.setExperienceType,
                    showSpan,
                    selectFromSource,
                    choosePassage,
                  }}
                />
                {technicalDetails}
              </div>
            </div>
          </div>
          <ApproveBar
            gate={gate}
            busy={busy}
            phase={editor.phase}
            tally={checks.tally}
            onApprove={requestApprove}
            confirming={confirmApprove}
            onConfirmApprove={confirmApproveAnyway}
            onKeepReviewing={keepReviewing}
          />
        </div>
      ) : approvedView.status !== "idle" ? (
        approvedDoc ? (
          <div className="mt-6">
            <PhoneTabs ids={READ_TAB_IDS} labels={REVIEW_TABS} label={REVIEW_TABS.readLabel} selected={readTab} prefix="read" onSelect={setReadTab} />
            <div className="grid gap-6 lg:grid-cols-12">
              <div
                id="read-panel-document"
                role="tabpanel"
                aria-labelledby="read-tab-document"
                className={`min-w-0 lg:col-span-8 ${readTab === "document" ? "" : "max-lg:hidden"}`}
              >
                <DocumentPane
                  blocks={approvedDoc.source_blocks}
                  highlights={approvedHighlights}
                  dispositions={blockDispositions(approvedDoc.revision)}
                  emphasised={emphasised}
                  unsearchable={unsearchable}
                  onRevealSpan={(key) => {
                    const parsed = parseEvidenceSpanKey(key);
                    if (!parsed) return;
                    setEmphasised(key);
                    setReadTab("experiences");
                    approvedCollapse.expand(parsed.experienceIndex);
                    afterRender(() => scrollToId(evidenceAnchorId(parsed.experienceIndex, parsed.evidenceIndex))?.focus({ preventScroll: true }));
                  }}
                  describeSpan={describeSpanIn(approvedDoc.revision)}
                  quiet
                />
              </div>
              <div
                id="read-panel-experiences"
                role="tabpanel"
                aria-labelledby="read-tab-experiences"
                className={`min-w-0 lg:col-span-4 ${readTab === "experiences" ? "" : "max-lg:hidden"}`}
              >
                {/* Scrolls with the page, as in review (F2). */}
                <ExperienceRail
                  mode="read"
                  draft={approvedDoc.revision}
                  blocks={approvedDoc.source_blocks}
                  blockNumbers={approvedNumbers}
                  collapse={approvedCollapse}
                  onShowSpan={showSpanIn(approvedDoc.revision)}
                />
                {technicalDetails}
              </div>
            </div>
          </div>
        ) : approvedView.status === "error" ? (
          <div role="alert" className="mt-6 rounded-panel border border-red-border bg-red-wash p-5">
            <p className="text-body-md text-ink">{approvedView.error}</p>
            <Button className="mt-3" onClick={approvedView.retry}>
              Try again
            </Button>
          </div>
        ) : (
          <p className="mt-6 rounded-panel border border-hairline bg-card p-6 text-body-md text-ink-secondary">Loading the approved version…</p>
        )
      ) : citation?.kind === "highlight" ? (
        <div className="mt-6">
          <DocumentPane blocks={blocks} highlights={highlights} />
        </div>
      ) : null}

      {assign && draft && <BlockAssignPopover state={assign} draft={draft} onAdd={addFromBlock} onClose={closeAssign} />}

      {touchBar && !popover && (
        <div
          role="toolbar"
          aria-label={REVIEW.selectionBar}
          style={{ top: touchBar.top, left: touchBar.left }}
          className="fixed z-40 flex gap-1.5 rounded-panel border border-hairline bg-raised p-1.5 shadow-raised"
        >
          <Button className="min-h-10 px-3 py-1.5" onClick={() => openPopoverFor(lastRange.current, true)}>
            {REVIEW.attachTo}
          </Button>
          <Button
            variant="ghost"
            className="min-h-10 px-3 py-1.5"
            onClick={() => {
              window.getSelection()?.removeAllRanges();
              setTouchBar(null);
            }}
          >
            {REVIEW.cancel}
          </Button>
        </div>
      )}

      {picker && <PassagePicker state={picker} blocks={blocks} onPick={pickPassage} onClose={() => setPicker(null)} />}

      {popover && (
        <SpanPopover
          state={popover}
          targets={targets}
          newItemTargets={newItemTargets}
          preferred={selecting}
          documentRef={documentRef}
          onAdd={addSpan}
          onClose={closePopover}
        />
      )}
      </div>
    </main>
  );
}
