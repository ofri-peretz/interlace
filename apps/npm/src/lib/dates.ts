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

/** What a chart shows: a preset window or a custom range, and whether it is drawn by day. */
export interface Span extends DayRange {
  daily: boolean;
  /** "last year" / "2026-01-05 to 2026-03-01", for captions. */
  label: string;
}

const isDay = (v: string | null | undefined): v is string =>
  !!v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(parseDay(v).getTime());

/** Up to ~3 months charts by day, the same rule the presets follow. */
export const DAILY_MAX_DAYS = 100;

/**
 * `?from=&to=` win over `?w=` when both are valid days; they are clamped to npm's
 * range and swapped if reversed. Otherwise the preset window (default 1y).
 */
export function spanOf(
  w: string | null | undefined,
  from: string | null | undefined,
  to: string | null | undefined,
  now: Date,
  presetLabel: (w: WindowKey) => string,
): Span & { window: WindowKey | null } {
  const end = yesterday(now);
  if (isDay(from) && isDay(to)) {
    const clamp = (d: string) =>
      d < NPM_EPOCH ? NPM_EPOCH : d > end ? end : d;
    const [a, b] = [clamp(from), clamp(to)].sort();
    const days = eachDay(a, b).length;
    return {
      start: a,
      end: b,
      daily: days <= DAILY_MAX_DAYS,
      label: `${a} to ${b}`,
      window: null,
    };
  }
  const window = isWindow(w) ? w : "1y";
  return {
    start: windowStart(end, window),
    end,
    daily: isDaily(window),
    label: presetLabel(window),
    window,
  };
}
