// node --test scripts/check-tokens.test.mjs
// check-tokens.mjs fails on a reference nothing defines and passes defined, fallback and runtime ones.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), "check-tokens.mjs");

function run(src, css = ":root { --primary: red; }\n") {
  const root = mkdtempSync(path.join(tmpdir(), "check-tokens-"));
  try {
    const files = {
      "packages/ui/styles/a.css": css,
      "packages/ui/src/a.tsx": src,
    };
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

for (const src of [
  `const to = 'var(--primary-active)';`,
  `<div className="p-(--spacing-lg)" />`,
  `<div style={{ color: "var(--nope)" }} />`,
]) {
  test(`fails: ${src}`, () => {
    const r = run(src);
    assert.equal(r.ok, false, r.out);
    assert.match(r.out, /is not defined/);
  });
}

for (const src of [
  `const to = 'var(--primary)';`,
  `<div className="scale-y-(--toc-read,0)" />`,
  `<div style={{ top: "var(--reading-offset, 0px)" }} />`,
  `<div className="w-(--anchor-width) origin-(--transform-origin)" />`,
  `el.style.setProperty("--pill-l", "4px"); <div className="[left:var(--pill-l)]" />`,
  `<div style={{ "--knob": 1, width: "calc(var(--knob) * 1px)" }} />`,
  `const k = \`var(--team-\${i})\`;`,
  `/** Resolve \`var(--name)\` a few levels deep. */`,
]) {
  test(`passes: ${src}`, () => {
    const r = run(src);
    assert.equal(r.ok, true, r.out);
  });
}
