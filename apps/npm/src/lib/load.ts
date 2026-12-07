/** Page loaders: everything one page needs for one subject, with `fetch` injected. */
import {
  addDays,
  isDaily,
  windowStart,
  yesterday,
  type WindowKey,
} from "./dates";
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
  sumSeries,
  weeklySums,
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

/** The stats need ten complete weeks, so a short window still fetches that far back. */
function fetchFrom(end: string, window: WindowKey): string {
  const start = windowStart(end, window);
  const floor = addDays(end, -76);
  return start < floor ? start : floor;
}

/**
 * Cut a fetched daily series down to the window, as days or complete weeks.
 * npm reports yesterday as 0 until it has counted it, so a daily trend drops a trailing 0.
 */
export function trendOf(
  daily: Point[],
  start: string,
  window: WindowKey,
): Point[] {
  const inWindow = daily.filter((p) => p.t >= start);
  if (!isDaily(window)) return weeklySums(inWindow);
  return inWindow.at(-1)?.v === 0 ? inWindow.slice(0, -1) : inWindow;
}

/** Downloads for one package: complete weeks for the stats, and the window's trend. */
export async function loadWeekly(
  f: Fetch,
  name: string,
  window: WindowKey,
  now: Date,
): Promise<{ weekly: Result<Point[]>; trend: Result<Point[]> }> {
  const end = yesterday(now);
  const daily = await fetchDownloads(f, name, fetchFrom(end, window), end);
  if (!daily.ok) return { weekly: daily, trend: daily };
  return {
    weekly: ok(weeklySums(daily.value), daily.source),
    trend: ok(
      trendOf(daily.value, windowStart(end, window), window),
      daily.source,
    ),
  };
}

export async function loadPackage(
  f: Fetch,
  name: string,
  window: WindowKey,
  now: Date,
): Promise<PackageFacts> {
  const [{ weekly, trend }, latest, published, bundle, dependents] =
    await Promise.all([
      loadWeekly(f, name, window, now),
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
  perPackage: { name: string; weekly: Result<Point[]> }[];
  failed: number;
}

/** Summed trend across a portfolio: daily series are added first, then cut into weeks. */
export async function loadAuthorTrend(
  f: Fetch,
  names: readonly string[],
  window: WindowKey,
  now: Date,
): Promise<AuthorTrend> {
  const end = yesterday(now);
  const many = await fetchManyDownloads(f, names, fetchFrom(end, window), end);
  const daily = names.map((name) => ({ name, daily: many[name] }));
  const okDaily = daily.flatMap((d) => (d.daily.ok ? [d.daily.value] : []));
  const total = sumSeries(okDaily);
  return {
    weekly: weeklySums(total),
    trend: trendOf(total, windowStart(end, window), window),
    perPackage: daily.map((d) => ({
      name: d.name,
      weekly: d.daily.ok
        ? ok(weeklySums(d.daily.value), d.daily.source)
        : d.daily,
    })),
    failed: daily.length - okDaily.length,
  };
}
