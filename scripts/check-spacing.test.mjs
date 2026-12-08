// node --test scripts/check-spacing.test.mjs
// check-spacing.mjs fails on each kind of off-grid value and passes on-grid ones.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "check-spacing.mjs",
);

function run(files) {
  const root = mkdtempSync(path.join(tmpdir(), "check-spacing-"));
  try {
    for (const [rel, body] of Object.entries(files)) {
      mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
      writeFileSync(path.join(root, rel), body);
    }
    const r = spawnSync("node", [SCRIPT, "--root", root], { encoding: "utf8" });
    return { ok: r.status === 0, out: r.stdout + r.stderr };
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

const tsx = (cls) => ({
  "packages/ui/src/a.tsx": `export const A = <div className="${cls}" />;\n`,
});
const css = (decl) => ({ "packages/ui/styles/a.css": `.a {\n  ${decl}\n}\n` });

for (const cls of [
  "py-1.5",
  "gap-0.5",
  "md:px-2.5",
  "-mx-1.5",
  "ps-3.5",
  "p-[3px]",
  "top-[0.9375rem]",
  "mt-[calc(var(--x)+0.375rem)]",
  "gap-1",
  "px-3",
  "sm:py-5",
  "-mt-1",
  "p-[4px]",
  "top-[0.75rem]",
  "p-(--spacing-lg)",
])
  test(`fails on ${cls}`, () => assert.equal(run(tsx(cls)).ok, false));

for (const cls of [
  "py-2 gap-2 px-4 -mx-2 p-0",
  "size-1.5 h-3 w-1 top-1/2",
  "translate-y-0.5",
  "p-[8px] top-[1.5rem] px-[0.1em]",
  "pb-[env(safe-area-inset-bottom,0px)]",
])
  test(`passes ${cls}`, () =>
    assert.equal(run(tsx(cls)).ok, true, run(tsx(cls)).out));

for (const decl of [
  "padding: 0.25rem 0.625rem;",
  "gap: 0.35rem;",
  "padding-inline-start: 14px;",
  "top: 6px;",
  "padding: 0.25rem 0.5rem;",
  "margin: 12px;",
])
  test(`fails on css ${decl}`, () => assert.equal(run(css(decl)).ok, false));

for (const decl of [
  "padding: 0.5rem 1rem;",
  "margin: 1.5em 0;",
  "gap: var(--gap);",
  "font-size: 0.875rem;",
])
  test(`passes css ${decl}`, () => assert.equal(run(css(decl)).ok, true));

test("passes a spacing token packages/ui/styles defines", () =>
  assert.equal(
    run({
      ...tsx("p-(--spacing-target)"),
      "packages/ui/styles/a.css": ":root {\n  --spacing-target: 1.5rem;\n}\n",
    }).ok,
    true,
  ));

test("skips the redesign-owned xy-chart", () =>
  assert.equal(
    run({ "packages/ui/src/charts/xy-chart.tsx": '<g className="gap-1.5" />' })
      .ok,
    true,
  ));
