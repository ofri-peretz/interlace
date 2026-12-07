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

/** Bulk endpoint takes comma-separated unscoped names (128 at most); scoped names go one by one. */
export async function fetchManyDownloads(
  f: Fetch,
  names: readonly string[],
  start: string,
  end: string,
): Promise<Record<string, Result<Point[]>>> {
  const out: Record<string, Result<Point[]>> = {};
  const results = await mapLimit(
    names,
    4,
    async (name) => [name, await fetchDownloads(f, name, start, end)] as const,
  );
  for (const [name, result] of results) out[name] = result;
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
