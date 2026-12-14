// node --test scripts/check-spec-paths.test.mjs
// check-spec-paths.mjs fails a spec naming an uncollected test or a new file in src/blocks.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), "check-spec-paths.mjs");

function run(spec) {
  const root = mkdtempSync(path.join(tmpdir(), "check-spec-paths-"));
  try {
    const files = {
      ".sdlc/intents/x/spec.md": spec,
      "packages/ui/src/blocks/old-shim.tsx": "export {};\n",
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

test("a test outside packages/ui/__tests__ fails", () => {
  const r = run("Proof: `npx vitest run packages/ui/src/patterns/a.test.tsx`\n");
  assert.equal(r.ok, false);
  assert.match(r.out, /never collected/);
});

test("a new file in src/blocks fails, braces expanded", () => {
  const r = run("Files in `packages/ui/src/{blocks,primitives}/fresh.tsx`\n");
  assert.equal(r.ok, false);
  assert.match(r.out, /src\/blocks\/fresh\.tsx/);
});

test("collected tests, patterns and existing shims pass", () => {
  const r = run(
    "`packages/ui/__tests__/a.test.tsx` `packages/ui/src/patterns/a.tsx` `packages/ui/src/blocks/old-shim.tsx`\n",
  );
  assert.equal(r.ok, true, r.out);
});
