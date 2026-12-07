/** Date helpers. Every date is a whole UTC day, written `YYYY-MM-DD`. */

/** The first day npm publishes download counts for. */
export const NPM_EPOCH = "2015-01-10";

export interface DayRange {
  start: string;
  end: string;
}

const MS_PER_DAY = 86_400_000;

export const parseDay = (day: string): Date => new Date(`${day}T00:00:00Z`);
export const formatDay = (date: Date): string =>
  date.toISOString().slice(0, 10);

export const addDays = (day: string, days: number): string =>
  formatDay(new Date(parseDay(day).getTime() + days * MS_PER_DAY));

/** Add calendar months, clamping to the last day of a shorter month (31 Aug + 6 months = 28 Feb). */
export function addMonths(day: string, months: number): string {
  const date = parseDay(day);
  const target = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1),
  );
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  target.setUTCDate(Math.min(date.getUTCDate(), lastDay));
  return formatDay(target);
}

/** The newest day npm may have counted: yesterday, UTC. */
export const yesterday = (now: Date): string => addDays(formatDay(now), -1);

export function eachDay(start: string, end: string): string[] {
  const days: string[] = [];
  for (let day = start; day <= end; day = addDays(day, 1)) days.push(day);
  return days;
}

/**
 * Split a range into consecutive ranges that each fit the API's 18-month limit.
 * The ranges touch without overlapping, so concatenating the answers needs no de-duplication.
 */
export function splitRange(
  start: string,
  end: string,
  maxMonths = 18,
): DayRange[] {
  const ranges: DayRange[] = [];
  let cursor = start;
  while (cursor <= end) {
    const limit = addDays(addMonths(cursor, maxMonths), -1);
    const chunkEnd = limit < end ? limit : end;
    ranges.push({ start: cursor, end: chunkEnd });
    cursor = addDays(chunkEnd, 1);
  }
  return ranges;
}

export const WINDOWS = ["1w", "1m", "3m", "6m", "1y", "3y", "all"] as const;
export type WindowKey = (typeof WINDOWS)[number];

export const isWindow = (
  value: string | null | undefined,
): value is WindowKey => WINDOWS.includes(value as WindowKey);

const MONTHS = { "1m": 1, "3m": 3, "6m": 6, "1y": 12, "3y": 36 } as const;

/** Short windows chart day by day; longer ones by complete weeks. */
export const isDaily = (window: WindowKey): boolean =>
  window === "1w" || window === "1m" || window === "3m";

export function windowStart(end: string, window: WindowKey): string {
  if (window === "all") return NPM_EPOCH;
  const start =
    window === "1w"
      ? addDays(end, -6)
      : addDays(addMonths(end, -MONTHS[window]), 1);
  return start < NPM_EPOCH ? NPM_EPOCH : start;
}

/** The Monday on or before a day. */
export function weekStart(day: string): string {
  const weekday = parseDay(day).getUTCDay(); // 0 = Sunday
  return addDays(day, -((weekday + 6) % 7));
}
