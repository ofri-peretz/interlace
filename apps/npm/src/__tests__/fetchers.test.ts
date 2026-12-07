import { describe, expect, it } from "vitest";
import { eventsByWeek, fetchRepos } from "../lib/github";
import {
  downloadSeconds,
  fetchBundle,
  fetchBundleHistory,
  fetchDependents,
  fetchDownloads,
  fetchManyDownloads,
  fetchPortfolio,
  searchAuthors,
  licenseOf,
  NETWORKS,
  searchPackages,
  sideEffectsOf,
  treeShakeable,
} from "../lib/npm";
import { fmtSeconds } from "../lib/format";
import { mapLimit } from "../lib/result";

type Route = (url: string) => { status?: number; body?: unknown } | Error;
const fakeFetch = (route: Route, calls: string[] = []) =>
  (async (input: RequestInfo | URL) => {
    const url = String(input);
    calls.push(url);
    const r = route(url);
    if (r instanceof Error) throw r;
    return {
      ok: (r.status ?? 200) < 400,
      status: r.status ?? 200,
      json: async () => r.body,
    } as Response;
  }) as typeof fetch;

describe("fetchDownloads", () => {
  it("splits a long range, merges the answers and gap-fills", async () => {
    const calls: string[] = [];
    const f = fakeFetch((url) => {
      const [, s] = url.match(/range\/(\d{4}-\d{2}-\d{2}):/)!;
      return { body: { downloads: [{ day: s, downloads: 10 }] } };
    }, calls);
    const res = await fetchDownloads(f, "react", "2020-01-01", "2023-06-30");
    expect(calls.length).toBe(3);
    expect(res.ok && res.value.length).toBe(1277);
    expect(res.ok && res.value[1].v).toBeNull();
    expect(res.ok && res.value[0].v).toBe(10);
  });
  it("reports an API error body as unavailable", async () => {
    const res = await fetchDownloads(
      fakeFetch(() => ({ body: { error: "package not found" } })),
      "nope",
      "2026-01-01",
      "2026-01-07",
    );
    expect(res).toMatchObject({ ok: false, reason: "package not found" });
  });
  it("turns HTTP and network failures into failed results", async () => {
    expect(
      await fetchDownloads(
        fakeFetch(() => ({ status: 429 })),
        "a",
        "2026-01-01",
        "2026-01-02",
      ),
    ).toMatchObject({ ok: false, reason: "HTTP 429" });
    expect(
      await fetchDownloads(
        fakeFetch(() => new Error("offline")),
        "a",
        "2026-01-01",
        "2026-01-02",
      ),
    ).toMatchObject({ ok: false, reason: "offline" });
  });
});

describe("other npm sources", () => {
  it("ecosyste.ms failure is unavailable, never 0", async () => {
    expect(
      await fetchDependents(
        fakeFetch(() => ({ status: 403 })),
        "react",
      ),
    ).toMatchObject({ ok: false });
    expect(
      await fetchDependents(
        fakeFetch(() => ({ body: {} })),
        "react",
      ),
    ).toMatchObject({ ok: false });
    const good = await fetchDependents(
      fakeFetch(() => ({
        body: { dependent_packages_count: 5, dependent_repos_count: 9 },
      })),
      "react",
    );
    expect(good).toMatchObject({ ok: true, value: { packages: 5, repos: 9 } });
  });
  it("encodes scoped names for bundlephobia", async () => {
    const calls: string[] = [];
    await fetchBundle(
      fakeFetch(
        () => ({ body: { size: 1, gzip: 1, dependencyCount: 0 } }),
        calls,
      ),
      "@types/node",
    );
    expect(calls[0]).toContain("%40types%2Fnode@latest");
  });
  it("keeps the last built versions, oldest first", async () => {
    const v = (version: string, publishedAt: string, size: number | null) => ({
      version,
      publishedAt,
      size,
      gzip: size == null ? null : size / 4,
      built: size != null,
    });
    const res = await fetchBundleHistory(
      fakeFetch(() => ({
        body: {
          versions: [
            v("3.0.0", "2026-03-01", 400),
            v("1.0.0", "2026-01-01", 100),
            v("2.0.0", "2026-02-01", null),
            v("2.1.0", "2026-02-15", 200),
            v("1.9.0", "2026-04-01", 300),
            v("4.0.0-canary.1", "2026-05-01", 500),
          ],
        },
      })),
      "a",
      2,
    );
    expect(res).toMatchObject({
      ok: true,
      value: [
        { version: "2.1.0", size: 200, gzip: 50 },
        { version: "3.0.0", size: 400, gzip: 100 },
      ],
    });
    expect(
      await fetchBundleHistory(
        fakeFetch(() => ({ status: 500 })),
        "a",
      ),
    ).toMatchObject({ ok: false });
    expect(
      await fetchBundleHistory(
        fakeFetch(() => ({ body: {} })),
        "a",
      ),
    ).toMatchObject({ ok: true, value: [] });
  });
  it("reads tree-shaking, side effects and download time", () => {
    const b = { size: 1, gzip: 50_000, dependencyCount: 0 };
    expect(treeShakeable(b)).toBe(false);
    expect(treeShakeable({ ...b, hasJSModule: "index.mjs" })).toBe(true);
    expect(sideEffectsOf(b)).toBeNull();
    expect(sideEffectsOf({ ...b, hasSideEffects: false })).toBe(
      "Side-effect free",
    );
    expect(sideEffectsOf({ ...b, hasSideEffects: true })).toBe(
      "Has side effects",
    );
    expect(sideEffectsOf({ ...b, hasSideEffects: ["a.js", "b.js"] })).toBe(
      "Side effects in 2 files",
    );
    expect(sideEffectsOf({ ...b, hasSideEffects: [] })).toBe(
      "Side-effect free",
    );
    expect(downloadSeconds(b.gzip, NETWORKS["Slow 3G"])).toBe(1);
    expect([0.12, 3.44, 42.1].map(fmtSeconds)).toEqual([
      "120 ms",
      "3.4 s",
      "42 s",
    ]);
  });
  it("reads string and object licenses", () => {
    expect(licenseOf({ name: "a", version: "1", license: "MIT" })).toBe("MIT");
    expect(
      licenseOf({ name: "a", version: "1", license: { type: "ISC" } }),
    ).toBe("ISC");
    expect(licenseOf({ name: "a", version: "1" })).toBeNull();
  });
  it("pages the maintainer search until the total is reached", async () => {
    const pkg = (n: number) => ({
      package: { name: `p${n}`, version: "1.0.0" },
    });
    const f = fakeFetch((url) => {
      const from = Number(url.match(/from=(\d+)/)![1]);
      return {
        body: {
          total: 300,
          objects: Array.from({ length: from === 0 ? 250 : 50 }, (_, i) =>
            pkg(from + i),
          ),
        },
      };
    });
    const res = await fetchPortfolio(f, "sindresorhus");
    expect(res.ok && res.value.length).toBe(300);
  });
  it("makes no request for an empty name (an empty maintainer: query pages to a CORS error)", async () => {
    const calls: string[] = [];
    const res = await fetchPortfolio(
      fakeFetch(() => ({ body: { total: 0, objects: [] } }), calls),
      " ",
    );
    expect(res.ok && res.value).toEqual([]);
    expect(calls).toEqual([]);
  });
  it("suggests maintainers containing the text, prefix matches first", async () => {
    const pkg = (...users: string[]) => ({
      package: { maintainers: users.map((username) => ({ username })) },
    });
    const f = fakeFetch(() => ({
      body: { objects: [pkg("bob", "SindreSorhus"), pkg("xsindre", "sindre")] },
    }));
    expect(await searchAuthors(f, "Sindre")).toEqual([
      "sindre",
      "sindresorhus",
      "xsindre",
    ]);
    expect(await searchAuthors(f, " ")).toEqual([]);
    const down = fakeFetch(() => ({ status: 500, body: {} }));
    expect(await searchAuthors(down, "a")).toEqual([]);
  });
});

describe("github", () => {
  it("drops forks and sorts repos by stars", async () => {
    const repo = (name: string, stars: number, fork = false) => ({
      name,
      stargazers_count: stars,
      fork,
    });
    const res = await fetchRepos(
      fakeFetch(() => ({
        body: [repo("a", 1), repo("b", 9), repo("c", 50, true)],
      })),
      "u",
    );
    expect(res.ok && res.value.map((r) => r.name)).toEqual(["b", "a"]);
  });
  it("groups events into Monday weeks", () => {
    const out = eventsByWeek([
      { type: "PushEvent", created_at: "2026-12-06T10:00:00Z" },
      { type: "PushEvent", created_at: "2026-12-01T10:00:00Z" },
      { type: "PushEvent", created_at: "2026-11-20T10:00:00Z" },
    ]);
    expect(out).toEqual([
      { t: "2026-11-16", v: 1 },
      { t: "2026-11-30", v: 2 },
    ]);
  });
});

describe("mapLimit", () => {
  it("keeps order and never exceeds the limit", async () => {
    let live = 0;
    let peak = 0;
    const out = await mapLimit([1, 2, 3, 4, 5], 2, async (n) => {
      peak = Math.max(peak, ++live);
      await Promise.resolve();
      live--;
      return n * 2;
    });
    expect(out).toEqual([2, 4, 6, 8, 10]);
    expect(peak).toBeLessThanOrEqual(2);
  });
});

describe("fetchManyDownloads", () => {
  it("batches unscoped names into one bulk call and fetches scoped ones alone", async () => {
    const calls: string[] = [];
    const f = fakeFetch((url) => {
      const [, s, names] = url.match(
        /range\/(\d{4}-\d{2}-\d{2}):[^/]+\/(.+)$/,
      )!;
      if (names.includes(","))
        return {
          body: Object.fromEntries(
            names
              .split(",")
              .map((n) => [
                n,
                n === "gone" ? null : { downloads: [{ day: s, downloads: 7 }] },
              ]),
          ),
        };
      return { body: { downloads: [{ day: s, downloads: 3 }] } };
    }, calls);
    const plain = Array.from({ length: 90 }, (_, i) => `p${i}`);
    const res = await fetchManyDownloads(
      f,
      [...plain, "gone", "@s/a", "@s/b"],
      "2026-01-01",
      "2026-01-07",
    );
    expect(calls.length).toBe(3);
    const p0 = res.p0;
    expect(p0.ok && p0.value[0].v).toBe(7);
    expect(res.gone.ok).toBe(false);
    const scoped = res["@s/a"];
    expect(scoped.ok && scoped.value[0].v).toBe(3);
  });
});

describe("searchPackages", () => {
  const reg = {
    objects: [
      {
        package: { name: "reac", description: "r" },
        downloads: { weekly: 76 },
      },
      {
        package: { name: "react", description: "R" },
        downloads: { weekly: 9 },
      },
    ],
  };
  const npms = [
    { package: { name: "react", description: "R" } },
    { package: { name: "react-dom" } },
  ];

  it("puts the prefix-aware order first and fills downloads from the registry", async () => {
    const f = fakeFetch((url) => ({
      body: new URL(url).hostname === "api.npms.io" ? npms : reg,
    }));
    expect(await searchPackages(f, "reac")).toEqual([
      { name: "react", description: "R", weekly: 9 },
      { name: "react-dom", description: undefined, weekly: undefined },
      { name: "reac", description: "r", weekly: 76 },
    ]);
  });

  it("falls back to the registry alone when npms.io fails", async () => {
    const f = fakeFetch((url) =>
      new URL(url).hostname === "api.npms.io"
        ? new Error("down")
        : { body: reg },
    );
    expect((await searchPackages(f, "reac")).map((s) => s.name)).toEqual([
      "reac",
      "react",
    ]);
  });

  it("asks nothing for a blank query", async () => {
    const calls: string[] = [];
    expect(
      await searchPackages(
        fakeFetch(() => ({ body: {} }), calls),
        "  ",
      ),
    ).toEqual([]);
    expect(calls).toEqual([]);
  });
});
