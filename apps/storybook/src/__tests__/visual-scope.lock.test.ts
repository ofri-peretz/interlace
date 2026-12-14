import { describe, expect, it } from "vitest";

/**
 * A pull request shoots and axes only the stories its diff can reach
 * (visual/scope.mjs); anything the scope cannot place runs everything.
 * A wrong "delta" would let a regression through unshot, so each rule is
 * pinned here on a small graph shaped like Storybook's preview-stats.json.
 */
// A string path: scope.mjs is plain JS that CI runs with node, outside tsc's program.
const SCOPE = "../../visual/scope.mjs";
const { scope, shards, axeArgs } = await import(SCOPE);

const STORIES = "/virtual:/@storybook/builder-vite/storybook-stories.js";
const modules = [
  { name: "./src/stories/primitives/Button.stories.tsx", reasons: [{ moduleName: STORIES }] },
  { name: "./src/stories/primitives/Badge.stories.tsx", reasons: [{ moduleName: STORIES }] },
  { name: "./src/stories/Intro.mdx", reasons: [{ moduleName: STORIES }] },
  {
    name: "./../../packages/ui/dist/primitives/button.js",
    reasons: [
      { moduleName: "./src/stories/primitives/Button.stories.tsx" },
      { moduleName: "./src/stories/Intro.mdx" },
    ],
  },
  {
    name: "./../../packages/ui/dist/lib/cn.js",
    reasons: [
      { moduleName: "./../../packages/ui/dist/primitives/button.js" },
      { moduleName: "./src/stories/primitives/Badge.stories.tsx" },
    ],
  },
  { name: "./.storybook/preview.css", reasons: [{ moduleName: "./.storybook/preview.ts" }] },
  { name: "./src/decorators.tsx", reasons: [{ moduleName: "./.storybook/preview.ts" }] },
];
const entries = [
  { id: "primitives-badge--default", importPath: "./src/stories/primitives/Badge.stories.tsx" },
];
const run = (...changed: string[]) => scope({ changed, modules, entries });

describe("visual scope on a pull request", () => {
  it("a component shoots the stories that import it, and no others", () => {
    expect(run("packages/ui/src/primitives/button.tsx")).toEqual({
      scope: "delta",
      stories: ["./src/stories/primitives/Button.stories.tsx"],
    });
  });

  it("a shared helper shoots every story it reaches", () => {
    expect(run("packages/ui/src/lib/cn.ts").stories).toEqual([
      "./src/stories/primitives/Badge.stories.tsx",
      "./src/stories/primitives/Button.stories.tsx",
    ]);
  });

  it("a changed baseline shoots its own story", () => {
    expect(run("apps/storybook/visual/baselines/dark/primitives-badge--default.png")).toEqual({
      scope: "delta",
      stories: ["./src/stories/primitives/Badge.stories.tsx"],
    });
  });

  it("docs, tests and other apps shoot nothing", () => {
    expect(run("README.md", "docs/x.md", "packages/ui/__tests__/a.test.ts", "apps/docs/page.tsx")).toEqual({
      scope: "delta",
      stories: [],
    });
  });

  it.each([
    ["preview CSS every story loads", "apps/storybook/.storybook/preview.css"],
    ["a decorator preview.ts imports", "apps/storybook/src/decorators.tsx"],
    ["the lockfile", "package-lock.json"],
    ["a stylesheet the graph does not hold", "packages/ui/src/styles/tokens.css"],
    ["the CI workflow", ".github/workflows/ci.yml"],
  ])("%s runs everything", (_, file) => {
    expect(run(file).scope).toBe("all");
  });

  it("a full run keeps every shard; a small delta runs one; no pixel shard runs on a pull request", () => {
    const full = shards({ scope: "all", reason: "" }, 200);
    expect(full.map((s: { shard: string }) => s.shard)).toEqual(["1/3", "2/3", "3/3"]);
    expect(full.every((s: { check: string }) => s.check === "a11y matrix")).toBe(true);
    const small = shards({ scope: "delta", stories: ["a"] }, 200);
    expect(small.map((s: { shard: string }) => s.shard)).toEqual(["1/1"]);
  });

  it("the story-by-story axe gate gets the same files as test-storybook patterns", () => {
    expect(axeArgs({ scope: "all", reason: "" })).toBe("all");
    expect(axeArgs({ scope: "delta", stories: [] })).toBe("none");
    expect(axeArgs({ scope: "delta", stories: ["./src/stories/A.stories.tsx"] })).toBe("src/stories/A.stories.tsx");
  });
});
