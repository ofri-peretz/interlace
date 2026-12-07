// The package-contract check must fail on a broken `exports` and pass on a sound one (rule 4).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { exportEntries } from "./package-contract.mjs";

const check = (fixture) =>
  spawnSync(
    "node",
    [
      "scripts/package-contract.mjs",
      `scripts/fixtures/package-contract/${fixture}`,
    ],
    { encoding: "utf8" },
  );

test("a sound package passes", () => {
  const r = check("good");
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test("an exports entry the tarball does not ship fails publint, attw and the import", () => {
  const r = check("broken-exports");
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stderr, /publint/);
  assert.match(r.stderr, /attw/);
  assert.match(
    r.stderr,
    /import\('package-contract-broken-exports\/missing'\) failed/,
  );
});

test("exportEntries reads every exports shape", () => {
  assert.deepEqual(
    exportEntries({ name: "x", type: "module", exports: "./i.js" }),
    [{ subpath: ".", require: false }],
  );
  assert.deepEqual(
    exportEntries({
      name: "x",
      exports: { require: "./i.cjs", import: "./i.js" },
    }),
    [{ subpath: ".", require: true }],
  );
  assert.deepEqual(
    exportEntries({
      name: "x",
      type: "module",
      exports: {
        ".": "./i.js",
        "./*": "./*.js",
        "./package.json": "./package.json",
      },
    }),
    [{ subpath: ".", require: false }],
  );
  assert.deepEqual(exportEntries({ name: "x", bin: "b.js" }), []);
  assert.deepEqual(exportEntries({ name: "x", main: "i.js" }), [
    { subpath: ".", require: true },
  ]);
});
