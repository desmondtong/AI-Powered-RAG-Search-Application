"use client";

import { useCallback, useState } from "react";
import { checkedStorageKey, checkedTally, experienceMarkId, readCheckedMarks, toggleCheckedMark } from "@/app/lib/experience/workspace/checkedMarks";
import type { CanonicalRevision } from "@/app/lib/experience/workspace/types";

/**
 * Which rail cards are expanded. Resets when `resetKey` (the draft revision) changes, to only `initial` open: the
 * first card with an open item, or the first card (design D4).
 */
export function useRailCollapse(resetKey: string | null, initial: number | null, count: number) {
  const fresh = () => new Set(initial === null ? [] : [initial]);
  const [store, setStore] = useState(() => ({ key: resetKey, open: fresh() }));
  let open = store.open;
  if (store.key !== resetKey) {
    open = fresh();
    setStore({ key: resetKey, open });
  }
  const isOpen = useCallback((index: number) => open.has(index), [open]);
  const toggle = useCallback(
    (index: number) =>
      setStore((current) => {
        const next = new Set(current.open);
        if (next.has(index)) next.delete(index);
        else next.add(index);
        return { ...current, open: next };
      }),
    [],
  );
  const expand = useCallback((index: number) => setStore((current) => (current.open.has(index) ? current : { ...current, open: new Set([...current.open, index]) })), []);
  const setAll = useCallback(
    (value: boolean) => setStore((current) => ({ ...current, open: new Set(value ? Array.from({ length: count }, (_, index) => index) : []) })),
    [count],
  );
  return { isOpen, toggle, expand, setAll };
}

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** "Checked" marks for the draft's cards, kept in this browser per revision. They never affect the approval gate. */
export function useCheckedMarks(draft: CanonicalRevision | null) {
  const revisionId = draft?.revision.revision_id ?? null;
  const ids = draft ? draft.experiences.map((experience, index) => experienceMarkId(experience, index)) : [];
  const [store, setStore] = useState<{ key: string | null; marks: Set<string> }>(() => ({
    key: revisionId,
    marks: revisionId ? readCheckedMarks(readStorage(checkedStorageKey(revisionId)), ids) : new Set(),
  }));
  let marks = store.marks;
  if (store.key !== revisionId) {
    marks = revisionId ? readCheckedMarks(readStorage(checkedStorageKey(revisionId)), ids) : new Set();
    setStore({ key: revisionId, marks });
  }
  const toggle = (index: number) => {
    if (!revisionId) return;
    const next = toggleCheckedMark(marks, ids[index]);
    setStore({ key: revisionId, marks: next });
    try {
      localStorage.setItem(checkedStorageKey(revisionId), JSON.stringify([...next]));
    } catch {
      // Without storage the marks last for this page view only.
    }
  };
  return {
    isChecked: (index: number) => marks.has(ids[index]),
    /** The first experience not yet marked checked, or null when all are. */
    firstUnchecked: () => {
      const index = ids.findIndex((id) => !marks.has(id));
      return index === -1 ? null : index;
    },
    toggle,
    tally: checkedTally(marks, ids),
  };
}
