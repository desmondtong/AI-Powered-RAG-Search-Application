/**
 * The child planner's split rule (`chooseSplitEnd` in `app/lib/experience/parentPlanning.ts`), mirrored for the
 * chunking figure's size control. A span no longer than the maximum stays whole. A longer one is cut at the latest
 * natural break before the target (paragraph, line, sentence, clause or word, whichever comes last), as long as that
 * break is past half the target; otherwise it is cut at the maximum. `chunking.test.ts` checks this against the real
 * planner's output in the snapshot.
 */
const BREAKPOINTS = ["\n\n", "\n", ". ", "; ", ", ", " "] as const;

export interface ChunkPart {
  start: number;
  end: number;
  text: string;
  /** The break the cut was made after, or "max" for a hard cut, or "end" for the last part. */
  cut: (typeof BREAKPOINTS)[number] | "max" | "end";
}

export function chooseSplitEnd(text: string, start: number, end: number, target: number, max: number) {
  const hardEnd = Math.min(end, start + max);
  if (hardEnd >= end) return { end, cut: "end" as const };
  const targetEnd = Math.min(hardEnd, start + target);
  const slice = text.slice(start, targetEnd);
  let bestBreak = -1;
  let bestLength = 0;
  let bestBreakpoint: (typeof BREAKPOINTS)[number] = " ";
  for (const breakpoint of BREAKPOINTS) {
    const candidate = slice.lastIndexOf(breakpoint);
    if (candidate > bestBreak) {
      bestBreak = candidate;
      bestLength = breakpoint.length;
      bestBreakpoint = breakpoint;
    }
  }
  if (bestBreak > Math.floor(target / 2)) return { end: start + bestBreak + bestLength, cut: bestBreakpoint };
  return { end: hardEnd, cut: "max" as const };
}

export function splitText(text: string, target: number, max: number): ChunkPart[] {
  if (!Number.isInteger(target) || target < 1 || !Number.isInteger(max) || max < target) {
    throw new Error("Split bounds must be positive integers with max >= target");
  }
  const parts: ChunkPart[] = [];
  let start = 0;
  while (start < text.length) {
    const { end, cut } = chooseSplitEnd(text, start, text.length, target, max);
    parts.push({ start, end, text: text.slice(start, end), cut });
    start = end;
  }
  return parts;
}

/** The figure keeps the real ratio between target and maximum (1,200 : 1,600) as the reader moves the target. */
export function maxForTarget(target: number, defaultTarget: number, defaultMax: number) {
  return Math.max(target, Math.round((target * defaultMax) / defaultTarget));
}
