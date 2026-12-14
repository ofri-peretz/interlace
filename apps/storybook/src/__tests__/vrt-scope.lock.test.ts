import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * What the nightly visual check (cq-vrt.yml, lostpixel.config.ts) covers:
 * every breakpoint, only the widths a component supports, and every chart.
 * A gap here is a regression nobody is shown, so each rule is pinned.
 */
// A string path: the config runs inside the Lost Pixel image, outside tsc's program.
const CONFIG = "../../lostpixel.config.ts";
const { config, BREAKPOINTS, breakpointsFor, inShard } = await import(CONFIG);

const STORIES = join(__dirname, "../stories");
const UI = join(__dirname, "../../../../packages/ui");
const UI_SRC = join(UI, "src");
/** `@interlace/ui/toc` → src/primitives/toc through the exports map; `patterns/x` → src/patterns/x. */
const exportsMap = JSON.parse(readFileSync(join(UI, "package.json"), "utf8")).exports as Record<
  string,
  { default?: string } | string
>;
const sourceOf = (subpath: string): string | undefined => {
  const entry = exportsMap[`./${subpath}`];
  const dist = typeof entry === "string" ? entry : entry?.default;
  const base = dist?.replace(/^\.\/dist\//, "").replace(/\.js$/, "") ?? subpath;
  return [".tsx", ".ts"].map((ext) => join(UI_SRC, base + ext)).find(existsSync);
};

const storyFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? storyFiles(join(dir, e.name))
      : e.name.endsWith(".stories.tsx")
        ? [join(dir, e.name)]
        : [],
  );
const stories = storyFiles(STORIES).map((path) => ({
  path,
  src: readFileSync(path, "utf8"),
}));

/** The module a story's `component:` is imported from, and its MIN_VIEWPORT. */
const componentMinViewport = (src: string): number | undefined => {
  const component = /^\s*component:\s*(\w+)/m.exec(src)?.[1];
  if (!component) return undefined;
  for (const m of src.matchAll(/import\s*\{([^}]*)\}\s*from\s*'@interlace\/ui\/([\w/-]+)'/g)) {
    const names = m[1]!.split(",").map((n) => n.trim().split(/\s+as\s+/).pop());
    if (!names.includes(component)) continue;
    const file = sourceOf(m[2]!);
    const min = file && /export const MIN_VIEWPORT\s*=\s*(\d+)/.exec(readFileSync(file, "utf8"));
    return min ? Number(min[1]) : undefined;
  }
  return undefined;
};

describe("nightly VRT scope", () => {
  it("shoots phone, tablet and desktop widths", () => {
    expect(BREAKPOINTS).toEqual([320, 375, 768, 1024, 1440]);
    expect(config.storybookShots.breakpoints).toEqual(BREAKPOINTS);
  });

  it("opens each page at its breakpoint, so the layout probe runs at that width", () => {
    // Lost Pixel 3.22 sizes the page to the breakpoint only when configureBrowser returns a
    // config; otherwise the probe runs at 1280px and misses every phone overflow.
    expect(config.configureBrowser?.({})).toBeTypeOf("object");
  });

  it("waits on the story, never on a fixed sleep", async () => {
    // Lost Pixel's defaults sleep ~2 s a shot: 7,660 shots a mode made the run time out (49218970844).
    expect([config.waitBeforeScreenshot, config.waitForFirstRequest, config.waitForLastRequest]).toEqual([0, 0, 0]);
    const calls: string[] = [];
    const page = {
      url: () => "http://x/iframe.html?id=a--b",
      viewportSize: () => ({ width: 320 }),
      clock: { install: async () => void calls.push("clock") },
      goto: async () => void calls.push("goto"),
      addInitScript: async () => void calls.push("init"),
      evaluate: async () => [],
      waitForFunction: async (fn: () => boolean) => void calls.push(`wait ${fn}`),
    };
    await config.beforeScreenshot(page, { shotName: "a--b" });
    // The no-motion style goes in before the story mounts, and the shot waits on the story itself.
    expect(calls.slice(0, 4)).toEqual(["clock", "init", "goto", expect.stringContaining("data-play-done")]);
  });

  it("skips the widths below a story's minViewport, and says so", () => {
    expect(breakpointsFor({})).toEqual(BREAKPOINTS);
    expect(breakpointsFor({ minViewport: 480 })).toEqual([768, 1024, 1440]);
    expect(breakpointsFor({ minViewport: 768 })).toEqual([768, 1024, 1440]);
    expect(breakpointsFor({ minViewport: 375 })).toEqual([375, 768, 1024, 1440]);
  });

  it("every story of a component wider than 320 px declares parameters.minViewport", () => {
    const missing = stories
      .filter((s) => (componentMinViewport(s.src) ?? 320) > 320 && !/\bminViewport\b/.test(s.src))
      .map((s) => s.path.slice(STORIES.length + 1));
    expect(missing).toEqual([]);
  });

  it("every chart has a story, so every chart is shot", () => {
    const unshot = readdirSync(join(UI_SRC, "charts"))
      .filter((f) => f.endsWith(".tsx"))
      .map((f) => f.replace(/\.tsx$/, ""))
      .filter((name) => !stories.some((s) => s.src.includes(`'@interlace/ui/charts/${name}'`)));
    expect(unshot).toEqual([]);
  });

  it("splits the stories into slices that cover each one exactly once", () => {
    // cq-vrt.yml runs each mode as 6 slices so no job runs long; a story in no slice is unchecked.
    const ids = storyFiles(STORIES).map((f, i) => `${f}--story-${i}`);
    for (const id of ids) {
      const hits = [1, 2, 3, 4, 5, 6].filter((k) => inShard(id, `${k}/6`));
      expect(hits, id).toHaveLength(1);
    }
    const sizes = [1, 2, 3, 4, 5, 6].map((k) => ids.filter((id) => inShard(id, `${k}/6`)).length);
    expect(Math.min(...sizes)).toBeGreaterThan(ids.length / 12);
  });
});
