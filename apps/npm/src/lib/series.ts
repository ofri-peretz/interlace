/** Pure series arithmetic. A missing day is `null`, never 0. */
import { addDays, eachDay, weekStart } from './dates';

export interface Point {
  t: string;
  v: number | null;
}

export interface DayRow {
  day: string;
  downloads: number;
}

/** One value per day from start to end; days the API did not return are `null`. */
export function fillGaps(rows: readonly DayRow[], start: string, end: string): Point[] {
  const byDay = new Map(rows.map((row) => [row.day, row.downloads]));
  return eachDay(start, end).map((t) => ({ t, v: byDay.get(t) ?? null }));
}

/**
 * Sum into Monday-start weeks. A week is kept only when all seven days are in the
 * series (a partial first or last week would read as a drop), and a week with a
 * missing day is a gap, not a smaller number.
 */
export function weeklySums(points: readonly Point[]): Point[] {
  const weeks = new Map<string, Point[]>();
  for (const point of points) {
    const key = weekStart(point.t);
    weeks.set(key, [...(weeks.get(key) ?? []), point]);
  }
  return [...weeks.entries()]
    .filter(([, days]) => days.length === 7)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([t, days]) => ({
      t,
      v: days.some((d) => d.v === null) ? null : days.reduce((sum, d) => sum + (d.v ?? 0), 0),
    }));
}

/**
 * The newest day npm has counted. Days it did not return are skipped, and so is one trailing 0:
 * npm reports yesterday as 0 until it has counted it.
 */
export function lastCounted(points: readonly Point[]): string | null {
  let i = points.length - 1;
  while (i >= 0 && points[i].v === null) i--;
  if (i > 0 && points[i].v === 0) i--;
  return points[i]?.t ?? null;
}

/**
 * Seven-day sums counted back from `end`, oldest first, each named by its first day. The newest one
 * is the "weekly downloads" npm shows. A calendar week would lag it by up to six days, so
 * `weeklySums` is for charts only. A partial first week is dropped and a missing day is a gap.
 */
export function trailingWeeks(points: readonly Point[], end = lastCounted(points)): Point[] {
  if (end === null) return [];
  const byDay = new Map(points.map((p) => [p.t, p.v]));
  const out: Point[] = [];
  for (let t = addDays(end, -6); byDay.has(t); t = addDays(t, -7)) {
    const days = eachDay(t, addDays(t, 6)).map((d) => byDay.get(d) ?? null);
    out.unshift({
      t,
      v: days.reduce((sum, v) => (sum === null || v === null ? null : sum + v), 0),
    });
  }
  return out;
}

export type Grain = 'day' | 'week' | 'month' | 'year';

/**
 * Days summed into calendar months (`2026-01`) or years (`2026`). Edge periods stay even when
 * partial; a period with a missing day is `null`.
 */
export function periodSums(points: readonly Point[], grain: 'month' | 'year'): Point[] {
  const len = grain === 'month' ? 7 : 4;
  const out = new Map<string, number | null>();
  for (const { t, v } of points) {
    const key = t.slice(0, len);
    const cur = out.has(key) ? out.get(key)! : 0;
    out.set(key, cur === null || v === null ? null : cur + v);
  }
  return [...out.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([t, v]) => ({ t, v }));
}

/** Add series day by day. A day is `null` only when no series has a number for it. */
export function sumSeries(list: readonly (readonly Point[])[]): Point[] {
  const totals = new Map<string, number | null>();
  for (const points of list) {
    for (const { t, v } of points) {
      const current = totals.get(t) ?? null;
      totals.set(t, v === null ? current : (current ?? 0) + v);
    }
  }
  return [...totals.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([t, v]) => ({ t, v }));
}

/** Last `n` weekly totals against the `n` before them, as a percentage. `null` when it cannot be said. */
export function growthPct(weekly: readonly Point[], n = 4): number | null {
  if (weekly.length < n * 2) return null;
  const recent = weekly.slice(-n);
  const before = weekly.slice(-n * 2, -n);
  const all = [...recent, ...before];
  if (all.some((p) => p.v === null)) return null;
  const sum = (points: Point[]) => points.reduce((total, p) => total + (p.v ?? 0), 0);
  const previous = sum(before);
  return previous === 0 ? null : ((sum(recent) - previous) / previous) * 100;
}

/** The newest week that has a number. */
export function latestValue(points: readonly Point[]): number | null {
  for (let i = points.length - 1; i >= 0; i--) {
    const v = points[i].v;
    if (v !== null) return v;
  }
  return null;
}

/** Each value as a percentage of the series' own peak, so packages of different size share an axis. */
export function normalizePeak(points: readonly Point[]): Point[] {
  const peak = Math.max(0, ...points.map((p) => p.v ?? 0));
  return points.map(({ t, v }) => ({
    t,
    v: v === null || peak === 0 ? null : Math.round((v / peak) * 1000) / 10,
  }));
}

/** Largest value over smallest positive value, across every series. `null` with nothing positive. */
export function spreadRatio(list: readonly (readonly Point[])[]): number | null {
  const values = list
    .flatMap((points) => points.map((p) => p.v))
    .filter((v): v is number => v !== null && v > 0);
  return values.length === 0 ? null : Math.max(...values) / Math.min(...values);
}

/** Auto log scale once the biggest value is more than 100x the smallest. */
export const LOG_SPREAD = 100;
export const needsLog = (list: readonly (readonly Point[])[]): boolean =>
  (spreadRatio(list) ?? 0) > LOG_SPREAD;

/** Rows for the CSV download and the table: one row per week, one column per package. */
export function weeklyRows(
  series: readonly { label: string; points: readonly Point[] }[],
  key = 'week',
): Record<string, string | number | null>[] {
  const slots = [...new Set(series.flatMap((s) => s.points.map((p) => p.t)))].sort();
  return slots.map((t) => {
    const row: Record<string, string | number | null> = { [key]: t };
    for (const s of series) row[s.label] = s.points.find((p) => p.t === t)?.v ?? null;
    return row;
  });
}

/** How many releases landed in each of the last `months` calendar months. */
export function releasesPerMonth(times: Record<string, string>, now: Date, months = 24): Point[] {
  const counts = new Map<string, number>();
  for (const [version, when] of Object.entries(times)) {
    if (version === 'created' || version === 'modified') continue;
    const key = when.slice(0, 7);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const out: Point[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const key = d.toISOString().slice(0, 7);
    out.push({ t: `${key}-01`, v: counts.get(key) ?? 0 });
  }
  return out;
}

/** Median days between consecutive releases, or `null` with fewer than two. */
export function medianGapDays(times: Record<string, string>): number | null {
  const stamps = Object.entries(times)
    .filter(([version]) => version !== 'created' && version !== 'modified')
    .map(([, when]) => Date.parse(when))
    .sort((a, b) => a - b);
  if (stamps.length < 2) return null;
  const gaps = stamps
    .slice(1)
    .map((s, i) => (s - stamps[i]) / 86_400_000)
    .sort((a, b) => a - b);
  const mid = Math.floor(gaps.length / 2);
  return gaps.length % 2 ? gaps[mid] : (gaps[mid - 1] + gaps[mid]) / 2;
}

export type MomentumLabel = 'Rising fast' | 'Rising' | 'Steady' | 'Cooling' | 'Declining';

/** Rank for sorting: Declining 0 to Rising fast 4. */
export const MOMENTUM_RANK: Record<MomentumLabel, number> = {
  Declining: 0,
  Cooling: 1,
  Steady: 2,
  Rising: 3,
  'Rising fast': 4,
};

export interface Momentum {
  /** Each period against the one before it, in %: 4 weeks, 13 weeks (3 months), 52 weeks. */
  g4: number | null;
  g13: number | null;
  g52: number | null;
  /**
   * Acceleration: the last 4 weeks' growth minus the 4-week pace the last 3 months
   * implied (g13 compounded down to 4 weeks). Positive means speeding up.
   */
  accel: number | null;
  label: MomentumLabel | null;
}

/** The 4-week pace a 13-week growth implies, compounded: (1 + g)^(4/13) - 1. */
const pace4 = (g13: number): number => ((1 + g13 / 100) ** (4 / 13) - 1) * 100;

/**
 * Growth over 4 weeks, 3 months and a year, and a plain label from the slope (g4)
 * and its acceleration. ponytail: fixed thresholds (±5% steady band, ±20% fast);
 * tune them against real packages if the labels read wrong.
 */
export function momentum(weekly: readonly Point[]): Momentum {
  const g4 = growthPct(weekly, 4);
  const g13 = growthPct(weekly, 13);
  const g52 = growthPct(weekly, 52);
  const accel = g4 === null || g13 === null ? null : g4 - pace4(g13);
  const label: MomentumLabel | null =
    g4 === null
      ? null
      : g4 >= 20 || (g4 >= 8 && (accel ?? 0) >= 5)
        ? 'Rising fast'
        : g4 >= 5
          ? 'Rising'
          : g4 <= -15 || (g4 <= -8 && (accel ?? 0) <= -5)
            ? 'Declining'
            : g4 <= -5
              ? 'Cooling'
              : 'Steady';
  return { g4, g13, g52, accel, label };
}
