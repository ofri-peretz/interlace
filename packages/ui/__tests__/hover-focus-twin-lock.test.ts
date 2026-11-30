/**
 * Hover focus twin lock: whatever a card shows a pointer, it shows a keyboard.
 *
 * A `group-hover:` class answers a pointer resting anywhere on a linked card:
 * the title turns primary, the cover zooms, an icon appears. A reader who
 * tabs to the same card got only the ring. The best systems (Linear,
 * Vercel, Stripe) give focus the same response as hover, so a keyboard user
 * sees the same "this is the thing you are about to open".
 *
 * Every `group-hover:<utility>` in shipped code must have a twin with the same
 * variant chain and utility under `group-focus-visible:` or
 * `group-focus-within:` in the same file. Named groups keep their name
 * (`group-hover/weave:` pairs with `group-focus-within/weave:`). ArticleCard
 * and Recap answered hover only before this lock.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = resolve(__dirname, "../src");

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return walk(path);
    return /\.tsx?$/.test(name) && !/\.(stories|test)\./.test(name)
      ? [path]
      : [];
  });

const FILES = walk(SRC);

const strip = (source: string): string =>
  source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

/** Every class token that carries a `group-hover` variant, comments removed. */
const hoverClasses = (code: string): string[] =>
  code.match(/(?<![\w-])[^\s'"`{}]*group-hover(?:\/[\w-]+)?:[^\s'"`{}]+/g) ??
  [];

/** The two keyboard twins a hover class may have. */
const twins = (cls: string): string[] =>
  ["group-focus-visible", "group-focus-within"].map((v) =>
    cls.replace(/group-hover(?=[/:])/, v),
  );

describe("hover responses have a keyboard focus twin", () => {
  it("reads real files", () => {
    expect(FILES.length).toBeGreaterThan(100);
  });

  it("finds the pattern it guards", () => {
    expect(hoverClasses("a motion-safe:group-hover:scale-105 b")).toEqual([
      "motion-safe:group-hover:scale-105",
    ]);
    expect(twins("group-hover/weave:[stroke-dashoffset:0]")).toEqual([
      "group-focus-visible/weave:[stroke-dashoffset:0]",
      "group-focus-within/weave:[stroke-dashoffset:0]",
    ]);
  });

  it("every group-hover class has a group-focus-visible or group-focus-within twin", () => {
    const bad = FILES.flatMap((file) => {
      const code = strip(readFileSync(file, "utf8"));
      const tokens = new Set(code.split(/[\s'"`{}]+/));
      return hoverClasses(code)
        .filter((cls) => !twins(cls).some((twin) => tokens.has(twin)))
        .map(
          (cls) =>
            `${relative(SRC, file)}: ${cls} (add ${twins(cls)[0]} so a keyboard user sees it too)`,
        );
    });
    expect(bad).toEqual([]);
  });
});
