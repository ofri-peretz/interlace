// @vitest-environment node
/**
 * Model Coverage Lock
 *
 * A `*-model.ts` file is a component's pure core: its rules, its reducer, its
 * arithmetic. Those are the files the coverage ratchet in `vitest.config.ts`
 * holds at 100%, and joining it is a one-line diff to `coverage.include`.
 *
 * That line is written by hand, so it can be forgotten: DataTable's
 * `data-table-model.ts` shipped with a full unit test but was never in the
 * list, so nothing stopped its coverage from falling. Every new model since
 * (#278, #285, #286) had to remember the line too. See docs/lessons.md.
 *
 * This lock reads the include globs from the config itself and fails for any
 * `*-model.ts` under `src/` that none of them match. A model that cannot be at
 * 100% yet goes in `NOT_YET` with a reason; that list may only shrink.
 */

import { describe, expect, it } from "vitest";
import { globSync } from "fs";
import { relative, resolve } from "path";
import config from "../vitest.config";

const PKG = resolve(__dirname, "..");

/** Model files that are not in the coverage ratchet yet, with the reason. May only shrink. */
const NOT_YET: Record<string, string> = {};

function includeGlobs(): string[] {
  const include =
    config.test?.coverage && "include" in config.test.coverage
      ? config.test.coverage.include
      : undefined;
  return Array.isArray(include) ? include : [];
}

function covered(): Set<string> {
  const files = new Set<string>();
  for (const pattern of includeGlobs()) {
    for (const file of globSync(pattern, { cwd: PKG })) files.add(file);
  }
  return files;
}

function models(): string[] {
  return globSync("src/**/*-model.ts", { cwd: PKG })
    .map((file) => relative(".", file))
    .sort();
}

describe("model coverage lock", () => {
  const inRatchet = covered();
  const all = models();

  it("finds the models and the include globs it checks", () => {
    expect(all.length).toBeGreaterThan(40);
    expect(includeGlobs().length).toBeGreaterThan(5);
  });

  it("every *-model.ts is in coverage.include, held at 100%", () => {
    const missing = all.filter(
      (file) => !inRatchet.has(file) && !(file in NOT_YET),
    );
    expect(
      missing,
      "Add these to coverage.include in packages/ui/vitest.config.ts (and test them to 100%):",
    ).toEqual([]);
  });

  it("NOT_YET lists only models that exist and are still outside the ratchet", () => {
    const stale = Object.keys(NOT_YET).filter(
      (file) => !all.includes(file) || inRatchet.has(file),
    );
    expect(stale, "Remove these entries from NOT_YET:").toEqual([]);
  });
});
