/** Page loaders: everything one page needs for one subject, with `fetch` injected. */
import { addDays, yesterday, type DayRange } from "./dates";
import {
  fetchBundle,
  fetchDependents,
  fetchDownloads,
  fetchManyDownloads,
  fetchLatest,
  fetchPublished,
  type Bundle,
  type Latest,
} from "./npm";
import { ok, type Fetch, type Result } from "./result";
import {
  growthPct,
  latestValue,
  momentum,
  sumSeries,
  periodSums,
  weeklySums,
  type Grain,
  type Point,
} from "./series";

export interface PackageFacts {
  name: string;
  /** Complete weeks, at least ten of them: what the stats read. */
  weekly: Result<Point[]>;
  /** What the chart draws for the window: days on short windows, weeks otherwise. */
  trend: Result<Point[]>;
  latest: Result<Latest>;
  published: Result<string>;
  bundle: Result<Bundle>;
  dependents: Result<{ packages: number; repos: number | null }>;
}

export const weeklyValue = (r: Result<Point[]> | null): number | null =>
  r?.ok ? latestValue(r.value) : null;
export const growthOf = (r: Result<Point[]> | null): number | null =>
  r?.ok ? growthPct(r.value) : null;
export const momentumOf = (r: Result<Point[]> | null) =>
  r?.ok ? momentum(r.value) : null;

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
  if (range.by === "day") return inWindow;
  if (range.by === "week") return weeklySums(inWindow);
  return periodSums(inWindow, range.by);
}

/** Downloads for one package: complete weeks for the stats, and the window's trend. */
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
    weekly: ok(weeklySums(daily.value), daily.source),
    trend: ok(trendOf(daily.value, range), daily.source),
  };
}

export async function loadPackage(
  f: Fetch,
  name: string,
  range: TrendRange,
  now: Date,
): Promise<PackageFacts> {
  const [{ weekly, trend }, latest, published, bundle, dependents] =
    await Promise.all([
      loadWeekly(f, name, range, now),
      fetchLatest(f, name),
      fetchPublished(f, name),
      fetchBundle(f, name),
      fetchDependents(f, name),
    ]);
  return { name, weekly, trend, latest, published, bundle, dependents };
}

export interface AuthorTrend {
  weekly: Point[];
  trend: Point[];
  perPackage: { name: string; weekly: Result<Point[]>; trend: Point[] }[];
  failed: number;
}

/** Summed trend across a portfolio: daily series are added first, then cut into weeks. */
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
  return {
    weekly: weeklySums(total),
    trend: trendOf(total, range),
    perPackage: daily.map((d) => ({
      name: d.name,
      weekly: d.daily.ok
        ? ok(weeklySums(d.daily.value), d.daily.source)
        : d.daily,
      trend: d.daily.ok ? trendOf(d.daily.value, range) : [],
    })),
    failed: daily.length - okDaily.length,
  };
}
