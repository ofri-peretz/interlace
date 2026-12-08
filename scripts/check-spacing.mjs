#!/usr/bin/env node
/**
 * Spacing grid gate (docs/philosophies/LAYOUT_PHILOSOPHY.md §3).
 *
 * Spacing sits on an 8px grid; the half step (4px) is the finest allowed, so every spacing value
 * is a multiple of 4px. Checked in packages/ui:
 *
 *   1. Tailwind spacing classes (padding, margin, gap, space-*, inset and its sides) never use the
 *      off-grid steps 0.5, 1.5, 2.5 or 3.5 (2, 6, 10, 14px). Use 1, 2, 3 or 4.
 *   2. Arbitrary spacing values (`p-[3px]`, `top-[0.9375rem]`) and CSS padding / margin / gap /
 *      inset declarations in packages/ui/styles use px or rem literals that are multiples of 4px
 *      (rem = 16px). `em`, `%`, `vh`, `var()` and `env()` are relative and not checked.
 *
 * Sizes (w-, h-, size-) and transforms are not spacing and are not checked.
 *
 *   node scripts/check-spacing.mjs [--root <dir>]
 */
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const argRoot = process.argv.indexOf("--root");
const ROOT =
  argRoot > -1
    ? path.resolve(process.argv[argRoot + 1])
    : path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// ponytail: xy-chart.tsx is owned by the npm redesign session; drop this once it lands.
const SKIP_FILES = new Set(["packages/ui/src/charts/xy-chart.tsx"]);
const SKIP_DIRS = new Set([
  "node_modules",
  "dist",
  "coverage",
  "storybook-static",
]);

const UTIL =
  "-?(?:p|px|py|pt|pr|pb|pl|ps|pe|m|mx|my|mt|mr|mb|ml|ms|me|gap|gap-x|gap-y|space-x|space-y|inset|inset-x|inset-y|top|left|right|bottom|start|end)";
const HALF = new RegExp(`(?<![\\w-])${UTIL}-[0-3]\\.5(?![\\w.])`, "g");
const ARBITRARY = new RegExp(`(?<![\\w-])${UTIL}-\\[([^\\]]+)\\]`, "g");
const CSS_DECL =
  /^\s*(?:padding|margin|gap|row-gap|column-gap|inset)(?:-[a-z-]+)?\s*:\s*([^;]+);/gm;
const CSS_SIDE = /^\s*(?:top|left|right|bottom)\s*:\s*([^;]+);/gm;

function offGrid(value) {
  const bad = [];
  for (const [lit, n, unit] of value.matchAll(
    /(?<![\w.-])(\d*\.?\d+)(px|rem)\b/g,
  )) {
    const px = Number(n) * (unit === "rem" ? 16 : 1);
    if (px % 4 !== 0) bad.push(`${lit} (${px}px)`);
  }
  return bad;
}

function* walk(dir) {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else yield p;
  }
}

const lineOf = (text, index) => text.slice(0, index).split("\n").length;
const failures = [];

for (const file of walk(path.join(ROOT, "packages/ui"))) {
  const rel = path.relative(ROOT, file).split(path.sep).join("/");
  if (SKIP_FILES.has(rel)) continue;
  const text = readFileSync(file, "utf8");
  if (/\.(tsx|ts|mdx)$/.test(file) && !/\.(test|spec)\.tsx?$/.test(file)) {
    for (const m of text.matchAll(HALF))
      failures.push(
        `${rel}:${lineOf(text, m.index)}  ${m[0]} is off the 4px grid`,
      );
    for (const m of text.matchAll(ARBITRARY))
      for (const b of offGrid(m[1]))
        failures.push(
          `${rel}:${lineOf(text, m.index)}  ${m[0]}: ${b} is off the 4px grid`,
        );
  }
  if (file.endsWith(".css"))
    for (const re of [CSS_DECL, CSS_SIDE])
      for (const m of text.matchAll(re))
        for (const b of offGrid(m[1]))
          failures.push(
            `${rel}:${lineOf(text, m.index)}  ${m[0].trim()}: ${b} is off the 4px grid`,
          );
}

if (failures.length) {
  console.error(
    `check-spacing: ${failures.length} value(s) off the 4px grid (LAYOUT_PHILOSOPHY §3)\n`,
  );
  for (const f of failures) console.error(`  ${f}`);
  process.exit(1);
}
console.log("check-spacing: ok");
