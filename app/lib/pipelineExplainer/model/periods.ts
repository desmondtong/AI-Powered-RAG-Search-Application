/**
 * Years facts as `computeYearsFact` builds them: inclusive month intervals, overlapping months counted once, unknown
 * periods left out, and the total rounded to one decimal of a year. `periods.test.ts` checks `mergedMonths` against the
 * real implementation in `app/lib/jdFit/facts.ts`.
 */
export function monthIndex(value: string) {
  const match = /^(\d{4})-(\d{2})$/.exec(value);
  if (!match) throw new Error(`Expected YYYY-MM, got ${value}`);
  return Number(match[1]) * 12 + Number(match[2]) - 1;
}

export function mergedMonths(intervals: ReadonlyArray<[number, number]>) {
  const sorted = [...intervals].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let total = 0;
  let current: [number, number] | null = null;
  for (const [start, end] of sorted) {
    if (current && start <= current[1]) {
      current[1] = Math.max(current[1], end);
      continue;
    }
    if (current) total += current[1] - current[0] + 1;
    current = [start, end];
  }
  if (current) total += current[1] - current[0] + 1;
  return total;
}

export interface PeriodInput {
  id: string;
  start: string | null;
  end: string | null;
  unknown?: boolean;
}

export interface YearsFactModel {
  intervals: Array<{ id: string; start: number; end: number }>;
  /** Months that more than one counted period covers. */
  overlapMonths: number;
  unknownIds: string[];
  totalMonths: number;
  totalYears: number;
}

export function yearsFact(periods: readonly PeriodInput[], today: string): YearsFactModel {
  const todayMonth = monthIndex(today);
  const intervals: YearsFactModel["intervals"] = [];
  const unknownIds: string[] = [];
  for (const period of periods) {
    if (period.unknown || !period.start) {
      unknownIds.push(period.id);
      continue;
    }
    const start = monthIndex(period.start);
    const end = Math.min(period.end ? monthIndex(period.end) : todayMonth, todayMonth);
    if (start > end) {
      unknownIds.push(period.id);
      continue;
    }
    intervals.push({ id: period.id, start, end });
  }
  const pairs = intervals.map((interval): [number, number] => [interval.start, interval.end]);
  const totalMonths = mergedMonths(pairs);
  const summed = pairs.reduce((sum, [start, end]) => sum + end - start + 1, 0);
  return {
    intervals,
    overlapMonths: summed - totalMonths,
    unknownIds,
    totalMonths,
    totalYears: Math.round((totalMonths / 12) * 10) / 10,
  };
}
