/** Page loaders: everything one page needs for one subject, with `fetch` injected. */
import { addDays, yesterday, type DayRange } from './dates';
import {
  fetchDependents,
  fetchDownloads,
  fetchManyDownloads,
  fetchLatest,
  fetchPublished,
  semverCompare,
  type Bundle,
  type BundleVersion,
  type Latest,
} from './npm';
import { ok, type Fetch, type Result } from './result';
import {
  growthPct,
  lastCounted,
  latestValue,
  momentum,
  sumSeries,
  periodSums,
  trailingWeeks,
  weeklySums,
  type Grain,
  type Point,
} from './series';

/** A bundle size and the version it was measured on, which can be older than latest. */
export type BundleSize = Pick<BundleVersion, 'version' | 'size' | 'gzip'>;

export interface PackageMeta {
  latest: Result<Latest>;
  published: Result<string>;
  dependents: Result<{ packages: number; repos: number | null }>;
}

export interface PackageFacts extends PackageMeta {
  name: string;
  /** Seven-day sums back from the newest counted day: what the stats read. */
  weekly: Result<Point[]>;
  /** What the chart draws for the window, by the range's grain. */
  trend: Result<Point[]>;
  /** `null` while bundlephobia has yet to answer. */
  bundle: Result<BundleSize> | null;
}

export const weeklyValue = (r: Result<Point[]> | null): number | null =>
  r?.ok ? latestValue(r.value) : null;
/** The last day of the week `weeklyValue` counts. */
export const weekEndOf = (r: Result<Point[]> | null): string | null => {
  const week = r?.ok ? r.value.findLast((p) => p.v !== null) : null;
  return week ? addDays(week.t, 6) : null;
};
export const growthOf = (r: Result<Point[]> | null): number | null =>
  r?.ok ? growthPct(r.value) : null;
export const momentumOf = (r: Result<Point[]> | null) => (r?.ok ? momentum(r.value) : null);

/** What a chart shows: a day range, drawn by day, complete week, month or year. */
export type TrendRange = DayRange & { by: Grain };

/**
 * The growth stats compare the last year with the year before, so every load
 * fetches at least 105 weeks back, whatever the chart shows.
 */
function fetchFrom(end: string, range: TrendRange): string {
  const floor = addDays(end, -735);
  return range.start < floor ? range.start : floor;
}

/**
 * Cut a fetched daily series down to the window, then group it by the range's grain.
 * npm reports yesterday as 0 until it has counted it, so a trailing 0 is dropped first.
 */
export function trendOf(daily: Point[], range: TrendRange): Point[] {
  const all = daily.filter((p) => p.t >= range.start && p.t <= range.end);
  const inWindow = all.at(-1)?.v === 0 ? all.slice(0, -1) : all;
  if (range.by === 'day') return inWindow;
  if (range.by === 'week') return weeklySums(inWindow);
  return periodSums(inWindow, range.by);
}

/** Downloads for one package: trailing weeks for the stats, and the window's trend. */
export async function loadWeekly(
  f: Fetch,
  name: string,
  range: TrendRange,
  now: Date,
): Promise<{ weekly: Result<Point[]>; trend: Result<Point[]> }> {
  const end = yesterday(now);
  const daily = await fetchDownloads(f, name, fetchFrom(end, range), end);
  if (!daily.ok) return { weekly: daily, trend: daily };
  return {
    weekly: ok(trailingWeeks(daily.value), daily.source),
    trend: ok(trendOf(daily.value, range), daily.source),
  };
}

export async function loadMeta(f: Fetch, name: string): Promise<PackageMeta> {
  const [latest, published, dependents] = await Promise.all([
    fetchLatest(f, name),
    fetchPublished(f, name),
    fetchDependents(f, name),
  ]);
  return { latest, published, dependents };
}

/**
 * The size to show now. Bundlephobia can take 30 seconds and then fail on a version nobody has asked
 * it for, so until (or unless) `built` answers, the newest version it has already built stands in,
 * under its own version number. A `null` argument has not answered yet; a `null` return is pending.
 */
export function sizeOf(
  latest: string | null,
  built: Result<Bundle> | null,
  history: Result<BundleVersion[]> | null,
): Result<BundleSize> | null {
  if (built?.ok) {
    const { version, size, gzip } = built.value;
    return ok({ version: version ?? latest ?? 'latest', size, gzip }, built.source);
  }
  const release = latest?.split('-')[0];
  const known = (history?.ok ? history.value : [])
    .filter((v) => !release || semverCompare(v.version, release) <= 0)
    .at(-1);
  if (known && history) return ok(known, history.source);
  return history ? built : null;
}

export interface AuthorTrend {
  weekly: Point[];
  trend: Point[];
  perPackage: { name: string; weekly: Result<Point[]>; trend: Point[] }[];
  failed: number;
}

/**
 * Summed trend across a portfolio: daily series are added first, then cut into weeks,
 * every package at the same day as the total, so the shares add up.
 */
export async function loadAuthorTrend(
  f: Fetch,
  names: readonly string[],
  range: TrendRange,
  now: Date,
): Promise<AuthorTrend> {
  const end = yesterday(now);
  const many = await fetchManyDownloads(f, names, fetchFrom(end, range), end);
  const daily = names.map((name) => ({ name, daily: many[name] }));
  const okDaily = daily.flatMap((d) => (d.daily.ok ? [d.daily.value] : []));
  const total = sumSeries(okDaily);
  const lastDay = lastCounted(total);
  return {
    weekly: trailingWeeks(total, lastDay),
    trend: trendOf(total, range),
    perPackage: daily.map((d) => ({
      name: d.name,
      weekly: d.daily.ok ? ok(trailingWeeks(d.daily.value, lastDay), d.daily.source) : d.daily,
      trend: d.daily.ok ? trendOf(d.daily.value, range) : [],
    })),
    failed: daily.length - okDaily.length,
  };
}
