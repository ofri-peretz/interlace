import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Two promises the workflows keep, read from their text:
 *
 * 1. Only the jobs that compare screenshots download the baseline PNGs
 *    (54 MB). Every other checkout is a partial, sparse clone without them.
 * 2. A pull request's a11y matrix job runs in delta mode: its shards come
 *    from storybook (build)'s scope, and the specs read it.
 * 3. No pull request check compares pixels: VRT runs nightly in cq-vrt.yml.
 */
const repo = join(__dirname, "..", "..", "..", "..");
const workflows = join(repo, ".github", "workflows");

/** Jobs that read the baselines: they keep the full checkout. */
const READS_BASELINES = new Set([
  "visual-baselines.yml#*", // writes and commits them
  "release.yml#*", // commits; a sparse tree must not reach a release commit
]);

type Checkout = { where: string; block: string };

function checkouts(file: string): Checkout[] {
  const lines = readFileSync(join(workflows, file), "utf8").split("\n");
  const out: Checkout[] = [];
  let job = "";
  lines.forEach((line, i) => {
    const j = /^ {2}([\w-]+):\s*$/.exec(line);
    if (j) job = j[1];
    const m = /^(\s*)(- )?uses: actions\/checkout@/.exec(line);
    if (!m) return;
    const indent = m[1].length + (m[2] ? 2 : 0);
    const body: string[] = [];
    for (const next of lines.slice(i + 1)) {
      const lead = next.length - next.trimStart().length;
      if (next.trim() && (lead < indent || (lead === indent && next.trimStart().startsWith("- ")))) break;
      body.push(next);
    }
    out.push({ where: `${file}#${job}`, block: body.join("\n") });
  });
  return out;
}

const all = readdirSync(workflows)
  .filter((f) => f.endsWith(".yml"))
  .flatMap(checkouts);
const keepsBaselines = (where: string) =>
  READS_BASELINES.has(where) || READS_BASELINES.has(`${where.split("#")[0]}#*`);
const SPARSE = [
  "filter: blob:none",
  "!/apps/storybook/visual/baselines/",
  "!/apps/storybook/visual/*-snapshots/",
  "sparse-checkout-cone-mode: false",
];

describe("baseline PNGs reach only the jobs that read them", () => {
  it("every other checkout is sparse and leaves them out", () => {
    const full = all
      .filter((c) => !keepsBaselines(c.where))
      .filter((c) => !SPARSE.every((s) => c.block.includes(s)))
      .map((c) => c.where);
    expect(full).toEqual([]);
  });

  it("no pull request job compares screenshots", () => {
    const ci = readFileSync(join(workflows, "ci.yml"), "utf8");
    expect(ci).not.toMatch(/--project=matrix|--project=chromium|name: storybook \(visual\)/);
    expect(readFileSync(join(workflows, "cq-vrt.yml"), "utf8")).not.toMatch(/^\s+pull_request/m);
  });
});

describe("a pull request runs the a11y checks in delta mode", () => {
  const ci = readFileSync(join(workflows, "ci.yml"), "utf8");
  const job = (name: string) => ci.split(/\n {2}(?=[\w-]+:\s*\n)/).find((j) => j.startsWith(`${name}:`)) ?? "";

  it("storybook (build) scopes a pull request by its diff", () => {
    const build = job("storybook-build");
    expect(build).toContain("--stats-json");
    expect(build).toContain("fetch-depth: 2");
    expect(build).toMatch(/git diff [^\n]*--name-only HEAD\^1 HEAD/);
    expect(build).toMatch(/node visual\/scope\.mjs storybook-static "\$RUNNER_TEMP\/changed\.txt"/);
  });

  it("the shards come from that scope, and the specs read it", () => {
    const visual = job("storybook-a11y-matrix");
    expect(visual).toContain("include: ${{ fromJSON(needs.storybook-build.outputs.matrix) }}");
    expect(visual).toContain("INTERLACE_VISUAL_SCOPE: storybook-static/visual-scope.json");
    const docker = readFileSync(join(repo, "apps/storybook/scripts/visual-docker.sh"), "utf8");
    expect(docker).toContain("-e INTERLACE_VISUAL_SCOPE=");
    const matrix = readFileSync(join(repo, "apps/storybook/visual/matrix.ts"), "utf8");
    expect(matrix).toContain("process.env.INTERLACE_VISUAL_SCOPE");
  });

  it("the story-by-story axe gate takes the same scope", () => {
    expect(job("storybook-a11y")).toContain("needs.storybook-build.outputs.axe");
  });
});

// Wall time on a pull request is mostly waiting for a runner from the shared pool, not job time.
describe("no run waits in the runner queue for nothing", () => {
  const ci = readFileSync(join(workflows, "ci.yml"), "utf8");

  it("no job waits for a separate install job (setup-node's npm cache already warms each one)", () => {
    expect(ci).not.toMatch(/^ {2}install:\s*$/m);
    expect(ci).not.toMatch(/needs: \[?install/);
  });

  it("a newer push to main cancels the older run in ci, lint and codeql", () => {
    for (const file of ["ci.yml", "lint.yml", "codeql.yml"]) {
      const text = readFileSync(join(workflows, file), "utf8");
      expect(text, file).toMatch(/group: .*github\.head_ref \|\| github\.ref \}\}/);
      expect(text, file).not.toMatch(/group: .*github\.run_id/);
    }
  });
});
