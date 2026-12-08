#!/usr/bin/env node
/**
 * Token resolution gate (docs/philosophies/COLOR_PHILOSOPHY.md, "Every token resolves").
 *
 * A CSS custom property that nothing defines resolves to nothing: `var(--x)` is the initial
 * value and `p-(--x)` drops the padding, with no error anywhere. Every reference without a
 * fallback in packages/ui/src must name a property packages/ui defines: a CSS declaration
 * (`--x:`), a style-object key (`'--x':`) or a `setProperty('--x', …)` call.
 *
 * Not checked: references with a fallback (`var(--x, 0)`, `-(--x,0)`) — those are consumer
 * knobs; names ending in `-` (template prefixes); Base UI's runtime variables; Tailwind's
 * own `--spacing`; test and story files.
 *
 *   node scripts/check-tokens.mjs [--root <dir>]
 */
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const argRoot = process.argv.indexOf("--root");
const ROOT =
  argRoot > -1
    ? path.resolve(process.argv[argRoot + 1])
    : path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const SKIP_DIRS = new Set(["node_modules", "dist", "coverage", "storybook-static"]);
// Set at runtime by Base UI on its popups, positioners, drawers and scroll areas.
const RUNTIME =
  /^--(?:anchor-|available-|transform-origin$|drawer-|scroll-area-|popup-|positioner-)/;
const CORE = new Set(["--spacing"]);

function* walk(dir) {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else yield p;
  }
}

const files = [...walk(path.join(ROOT, "packages/ui"))];
const DEFINED = new Set();
for (const file of files) {
  if (!/\.(css|tsx?|mjs)$/.test(file)) continue;
  const text = readFileSync(file, "utf8");
  for (const [, t] of text.matchAll(/(--[\w-]+)\s*:/g)) DEFINED.add(t);
  for (const [, t] of text.matchAll(/['"`](--[\w-]+)['"`]\s*[:,]/g)) DEFINED.add(t);
}

// Drop comments so prose like "resolve `var(--name)`" is not a reference.
const code = (text) =>
  text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " ")).replace(/^\s*\/\/.*$/gm, "");

const errors = [];
for (const file of files) {
  const rel = path.relative(ROOT, file);
  if (!rel.startsWith(path.join("packages", "ui", "src"))) continue;
  if (!/\.tsx?$/.test(file) || /\.(test|stories)\.tsx?$/.test(file)) continue;
  const text = code(readFileSync(file, "utf8"));
  for (const m of text.matchAll(/(?:var\(|-\()\s*(--[\w-]+)\s*([,)])?/g)) {
    const [, name, next] = m;
    if (next === "," || name.endsWith("-") || CORE.has(name) || RUNTIME.test(name)) continue;
    if (DEFINED.has(name)) continue;
    const line = text.slice(0, m.index).split("\n").length;
    errors.push(`${rel}:${line}  ${name} is not defined anywhere in packages/ui`);
  }
}

if (errors.length) {
  console.error(`check-tokens: ${errors.length} unresolved token reference(s)\n`);
  for (const e of errors) console.error(`  ${e}`);
  console.error(
    "\nDefine the token (semantics.css maps the --interlace-* brand tier) or give it a fallback.",
  );
  process.exit(1);
}
console.log("check-tokens: every token reference resolves");
