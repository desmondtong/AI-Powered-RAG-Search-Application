/**
 * Non-blocking "Checked" marks on review cards (design D4). Kept in this browser per draft revision as a list of
 * experience logical IDs. They feed the "N of M checked" tally only and never affect the approval gate.
 */

export function checkedStorageKey(revisionId: string) {
  return `review.checked.${revisionId}`;
}

/** The stored marks that still name an experience of this draft; anything unreadable counts as none. */
export function readCheckedMarks(raw: string | null, experienceIds: readonly string[]): Set<string> {
  if (!raw) return new Set();
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    const known = new Set(experienceIds);
    return new Set(parsed.filter((id): id is string => typeof id === "string" && known.has(id)));
  } catch {
    return new Set();
  }
}

export function toggleCheckedMark(marks: ReadonlySet<string>, id: string): Set<string> {
  const next = new Set(marks);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}

/** A stable ID per card: the logical ID when the draft has one, else its position. */
export function experienceMarkId(experience: { logical_id?: string | null }, index: number) {
  return experience.logical_id || `#${index}`;
}

export function checkedTally(marks: ReadonlySet<string>, experienceIds: readonly string[]) {
  return { checked: experienceIds.filter((id) => marks.has(id)).length, total: experienceIds.length };
}
