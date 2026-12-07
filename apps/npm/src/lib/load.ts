/** Page loaders: everything one page needs for one subject, with `fetch` injected. */
import { windowStart, yesterday, type WindowKey } from "./dates";
import {
  fetchBundle,
  fetchDependents,
  fetchDownloads,
  fetchLatest,
  fetchPublished,
  type Bundle,
  type Latest,
} from "./npm";
import { mapLimit, ok, type Fetch, type Result } from "./result";
import {
  growthPct,
  latestValue,
  sumSeries,
  weeklySums,
  type Point,
} from "./series";

export interface PackageFacts {
  name: string;
  weekly: Result<Point[]>;
  latest: Result<Latest>;
  published: Result<string>;
  bundle: Result<Bundle>;
  dependents: Result<{ packages: number; repos: number | null }>;
}

export const weeklyValue = (r: Result<Point[]> | null): number | null =>
  r?.ok ? latestValue(r.value) : null;
export const growthOf = (r: Result<Point[]> | null): number | null =>
  r?.ok ? growthPct(r.value) : null;

/** Daily downloads over the window, as complete Monday-start weeks. */
export async function loadWeekly(
  f: Fetch,
  name: string,
  window: WindowKey,
  now: Date,
): Promise<Result<Point[]>> {
  const end = yesterday(now);
  const daily = await fetchDownloads(f, name, windowStart(end, window), end);
  return daily.ok ? ok(weeklySums(daily.value), daily.source) : daily;
}

export async function loadPackage(
  f: Fetch,
  name: string,
  window: WindowKey,
  now: Date,
): Promise<PackageFacts> {
  const [weekly, latest, published, bundle, dependents] = await Promise.all([
    loadWeekly(f, name, window, now),
    fetchLatest(f, name),
    fetchPublished(f, name),
    fetchBundle(f, name),
    fetchDependents(f, name),
  ]);
  return { name, weekly, latest, published, bundle, dependents };
}

export interface AuthorTrend {
  weekly: Point[];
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
  const start = windowStart(end, window);
  const daily = await mapLimit(names, 4, async (name) => ({
    name,
    daily: await fetchDownloads(f, name, start, end),
  }));
  const okDaily = daily.flatMap((d) => (d.daily.ok ? [d.daily.value] : []));
  return {
    weekly: weeklySums(sumSeries(okDaily)),
    perPackage: daily.map((d) => ({
      name: d.name,
      weekly: d.daily.ok
        ? ok(weeklySums(d.daily.value), d.daily.source)
        : d.daily,
    })),
    failed: daily.length - okDaily.length,
  };
}
