/** npm-side fetchers. Every one takes `fetch` so tests inject fixtures. */
import { splitRange } from "./dates";
import { fillGaps, type DayRow, type Point } from "./series";
import { fail, getJson, mapLimit, ok, type Fetch, type Result } from "./result";

export const SRC = {
  downloads: {
    label: "npm downloads API",
    href: "https://github.com/npm/registry/blob/main/docs/download-counts.md",
  },
  registry: { label: "npm registry", href: "https://registry.npmjs.org" },
  bundle: { label: "Bundlephobia", href: "https://bundlephobia.com" },
  dependents: { label: "ecosyste.ms", href: "https://packages.ecosyste.ms" },
};

interface RangeBody {
  downloads?: DayRow[];
  error?: string;
}

/** Daily downloads for one package, split into 18-month calls and merged. */
export async function fetchDownloads(
  f: Fetch,
  name: string,
  start: string,
  end: string,
): Promise<Result<Point[]>> {
  const parts = await mapLimit(
    splitRange(start, end),
    3,
    ({ start: s, end: e }) =>
      getJson<RangeBody>(
        f,
        `https://api.npmjs.org/downloads/range/${s}:${e}/${name}`,
        SRC.downloads,
      ),
  );
  const rows: DayRow[] = [];
  for (const part of parts) {
    if (!part.ok) return part;
    if (part.value.error) return fail(part.value.error, SRC.downloads);
    rows.push(...(part.value.downloads ?? []));
  }
  return ok(fillGaps(rows, start, end), SRC.downloads);
}

export interface Latest {
  name: string;
  version: string;
  description?: string;
  license?: string | { type?: string };
  homepage?: string;
  repository?: string | { url?: string };
  keywords?: string[];
  maintainers?: { name: string }[];
  dependencies?: Record<string, string>;
}

export const fetchLatest = (f: Fetch, name: string) =>
  getJson<Latest>(f, `https://registry.npmjs.org/${name}/latest`, SRC.registry);

export interface Packument {
  time?: Record<string, string>;
  "dist-tags"?: Record<string, string>;
}

/** The full packument carries every publish time; it can be large, so only the package page asks for it. */
export const fetchPackument = (f: Fetch, name: string) =>
  getJson<Packument>(f, `https://registry.npmjs.org/${name}`, SRC.registry);

export const licenseOf = (latest: Latest): string | null =>
  typeof latest.license === "string"
    ? latest.license
    : (latest.license?.type ?? null);

export interface Bundle {
  size: number;
  gzip: number;
  dependencyCount: number;
  hasJSModule?: unknown;
  hasJSNext?: unknown;
  isModuleType?: boolean;
  hasSideEffects?: boolean | string[];
}

/** An ES module entry lets a bundler drop unused exports. */
export const treeShakeable = (b: Bundle): boolean =>
  Boolean(b.hasJSModule || b.hasJSNext || b.isModuleType);

/** "Side-effect free", "Side effects in 3 files", "Has side effects", or null when bundlephobia does not say. */
export function sideEffectsOf(b: Bundle): string | null {
  const s = b.hasSideEffects;
  if (s === undefined) return null;
  if (Array.isArray(s))
    return s.length ? `Side effects in ${s.length} files` : "Side-effect free";
  return s ? "Has side effects" : "Side-effect free";
}

/**
 * Seconds to download `gzip` bytes. Rates follow bundlephobia's: slow 3G 50 kB/s, 4G 875 kB/s.
 * ponytail: bandwidth only, no latency; add round trips if anyone compares with real loads.
 */
export const NETWORKS = { "Slow 3G": 50_000, "4G": 875_000 } as const;
export const downloadSeconds = (gzip: number, bytesPerSecond: number): number =>
  gzip / bytesPerSecond;

export interface BundleVersion {
  version: string;
  publishedAt: string;
  size: number;
  gzip: number;
}

interface HistoryBody {
  versions?: {
    version: string;
    publishedAt?: string;
    size: number | null;
    gzip: number | null;
    built?: boolean;
  }[];
}

/** Release versions by their numbers; prereleases are filtered out before this. */
const semverCompare = (a: string, b: string): number => {
  const [x, y] = [a, b].map((v) => v.split(".").map(Number));
  for (let i = 0; i < 3; i++)
    if (x[i] !== y[i]) return (x[i] ?? 0) - (y[i] ?? 0);
  return 0;
};

/**
 * The highest `limit` release versions bundlephobia has built, lowest first. Ordered by version, not
 * date: a backport such as 18.3.2 published after 19.0.0 sits before it.
 */
export async function fetchBundleHistory(
  f: Fetch,
  name: string,
  limit = 15,
): Promise<Result<BundleVersion[]>> {
  const res = await getJson<HistoryBody>(
    f,
    `https://bundlephobia.com/api/package-history?package=${encodeURIComponent(name)}`,
    SRC.bundle,
  );
  if (!res.ok) return res;
  const built = (res.value.versions ?? [])
    .filter((v) => v.built !== false && v.size != null && v.gzip != null)
    .map((v) => ({
      version: v.version,
      publishedAt: v.publishedAt ?? "",
      size: v.size as number,
      gzip: v.gzip as number,
    }))
    .filter((v) => !v.version.includes("-"))
    .sort((a, b) => semverCompare(a.version, b.version));
  return ok(built.slice(-limit), SRC.bundle);
}

export const fetchBundle = (f: Fetch, name: string) =>
  getJson<Bundle>(
    f,
    `https://bundlephobia.com/api/size?package=${encodeURIComponent(name)}@latest`,
    SRC.bundle,
  );

interface EcosystemsBody {
  dependent_packages_count?: number;
  dependent_repos_count?: number;
}

/** ecosyste.ms rate-limits: any failure is "unavailable", and a missing count is never 0. */
export async function fetchDependents(
  f: Fetch,
  name: string,
): Promise<Result<{ packages: number; repos: number | null }>> {
  const res = await getJson<EcosystemsBody>(
    f,
    `https://packages.ecosyste.ms/api/v1/registries/npmjs.org/packages/${name}`,
    SRC.dependents,
  );
  if (!res.ok) return res;
  if (typeof res.value.dependent_packages_count !== "number")
    return fail("no count in response", SRC.dependents);
  return ok(
    {
      packages: res.value.dependent_packages_count,
      repos: res.value.dependent_repos_count ?? null,
    },
    SRC.dependents,
  );
}

interface SearchBody {
  total?: number;
  objects?: {
    package: {
      name: string;
      description?: string;
      version: string;
      date?: string;
    };
    downloads?: { weekly?: number };
  }[];
}

export interface PortfolioPackage {
  name: string;
  description: string | null;
  version: string;
  date: string | null;
}

/** Packages whose current maintainer list holds `user`, paged 250 at a time. */
export async function fetchPortfolio(
  f: Fetch,
  user: string,
): Promise<Result<PortfolioPackage[]>> {
  const packages: PortfolioPackage[] = [];
  if (!user.trim()) return ok(packages, SRC.registry);
  for (let from = 0; ; from += 250) {
    const page = await getJson<SearchBody>(
      f,
      `https://registry.npmjs.org/-/v1/search?text=maintainer:${encodeURIComponent(user)}&size=250&from=${from}`,
      SRC.registry,
    );
    if (!page.ok) return page;
    const objects = page.value.objects ?? [];
    for (const { package: p } of objects) {
      packages.push({
        name: p.name,
        description: p.description ?? null,
        version: p.version,
        date: p.date ?? null,
      });
    }
    if (objects.length < 250 || packages.length >= (page.value.total ?? 0))
      break;
  }
  return ok(packages, SRC.registry);
}

/**
 * Bulk endpoint: up to 128 unscoped names per call, ranges of 365 days at most.
 * Scoped names are not allowed in bulk and go one by one. 94 packages over a
 * year is 1 bulk call plus the scoped ones, instead of 94 calls that trip npm's 429.
 */
export async function fetchManyDownloads(
  f: Fetch,
  names: readonly string[],
  start: string,
  end: string,
): Promise<Record<string, Result<Point[]>>> {
  const out: Record<string, Result<Point[]>> = {};
  const scoped = names.filter((n) => n.startsWith("@"));
  const plain = names.filter((n) => !n.startsWith("@"));
  const groups: string[][] = [];
  for (let i = 0; i < plain.length; i += 128)
    groups.push(plain.slice(i, i + 128));
  const ranges = splitRange(start, end, 11); // ponytail: 11 months keeps a leap-year chunk under the 365-day cap
  const rows = new Map<string, DayRow[]>(plain.map((n) => [n, []]));
  const failed = new Map<string, string>();
  const jobs = groups.flatMap((g) => ranges.map((r) => ({ g, r })));
  await mapLimit(jobs, 3, async ({ g, r }) => {
    // A single name hits the single-package shape, so a group of one uses fetchDownloads below.
    if (g.length === 1) {
      const one = await fetchDownloads(f, g[0], r.start, r.end);
      if (!one.ok) failed.set(g[0], one.reason);
      else
        rows
          .get(g[0])!
          .push(
            ...one.value.flatMap((p) =>
              p.v === null ? [] : [{ day: p.t, downloads: p.v }],
            ),
          );
      return;
    }
    const res = await getJson<Record<string, RangeBody | null>>(
      f,
      `https://api.npmjs.org/downloads/range/${r.start}:${r.end}/${g.join(",")}`,
      SRC.downloads,
    );
    for (const name of g) {
      if (!res.ok) failed.set(name, res.reason);
      else if (res.value[name] === null) failed.set(name, "package not found");
      else rows.get(name)!.push(...(res.value[name]?.downloads ?? []));
    }
  });
  for (const name of plain)
    out[name] = failed.has(name)
      ? fail(failed.get(name)!, SRC.downloads)
      : ok(fillGaps(rows.get(name)!, start, end), SRC.downloads);
  const single = await mapLimit(scoped, 3, (name) =>
    fetchDownloads(f, name, start, end),
  );
  scoped.forEach((name, i) => (out[name] = single[i]));
  return out;
}

/** `/latest` has no publish time and the full packument can be megabytes; search carries the date of the latest publish. */
export async function fetchPublished(
  f: Fetch,
  name: string,
): Promise<Result<string>> {
  const res = await getJson<SearchBody>(
    f,
    `https://registry.npmjs.org/-/v1/search?text=${encodeURIComponent(name)}&size=10`,
    SRC.registry,
  );
  if (!res.ok) return res;
  const date = res.value.objects?.find((o) => o.package.name === name)?.package
    .date;
  return date
    ? ok(date, SRC.registry)
    : fail("not in search results", SRC.registry);
}

export interface Suggestion {
  name: string;
  description?: string;
  weekly?: number;
}

interface RegistrySearch {
  objects?: {
    package: { name: string; description?: string };
    downloads?: { weekly?: number };
  }[];
}
interface NpmsSuggestion {
  package: { name: string; description?: string };
}

/**
 * Typeahead for the package picker. The registry search ranks by text match, so "reac" never
 * returns react; npms.io's suggestions are prefix- and popularity-aware but carry no download
 * counts. Ask both, list npms.io's order first, and take weekly downloads from the registry.
 */
export async function searchPackages(
  f: Fetch,
  query: string,
  size = 8,
): Promise<Suggestion[]> {
  const q = encodeURIComponent(query.trim());
  if (!q) return [];
  const [reg, npms] = await Promise.all([
    getJson<RegistrySearch>(
      f,
      `https://registry.npmjs.org/-/v1/search?text=${q}&size=${size}`,
      SRC.registry,
    ),
    getJson<NpmsSuggestion[]>(
      f,
      `https://api.npms.io/v2/search/suggestions?q=${q}&size=${size}`,
      SRC.registry,
    ),
  ]);
  const weekly = new Map<string, number | undefined>();
  const out = new Map<string, Suggestion>();
  for (const o of reg.ok ? (reg.value.objects ?? []) : [])
    weekly.set(o.package.name, o.downloads?.weekly);
  const add = (name: string, description?: string) => {
    if (!out.has(name))
      out.set(name, { name, description, weekly: weekly.get(name) });
  };
  for (const s of npms.ok && Array.isArray(npms.value) ? npms.value : [])
    add(s.package.name, s.package.description);
  for (const o of reg.ok ? (reg.value.objects ?? []) : [])
    add(o.package.name, o.package.description);
  return [...out.values()].slice(0, size);
}

interface MaintainerSearch {
  objects?: { package: { maintainers?: { username?: string }[] } }[];
}

/**
 * Typeahead for npm usernames. npm has no user search, so this searches packages for the text and
 * keeps the maintainers whose username contains it, prefix matches first.
 */
// ponytail: only finds users who maintain a package matching the text; 250 results (the API max) per lookup; a user index would need a server.
export async function searchAuthors(
  f: Fetch,
  query: string,
  size = 8,
): Promise<string[]> {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const res = await getJson<MaintainerSearch>(
    f,
    `https://registry.npmjs.org/-/v1/search?text=${encodeURIComponent(q)}&size=250`,
    SRC.registry,
  );
  const names = new Set<string>();
  for (const o of res.ok ? (res.value.objects ?? []) : [])
    for (const m of o.package.maintainers ?? [])
      if (m.username?.toLowerCase().includes(q))
        names.add(m.username.toLowerCase());
  return [...names]
    .sort(
      (a, b) =>
        Number(!a.startsWith(q)) - Number(!b.startsWith(q)) ||
        a.localeCompare(b),
    )
    .slice(0, size);
}
