#!/usr/bin/env node
/**
 * Engagement doctrine gate (docs/philosophies/ENGAGEMENT_PHILOSOPHY.md).
 *
 *   A. Reduced motion (ENG-75). A source file that animates from JavaScript (requestAnimationFrame,
 *      the motion library, element.animate) must read the reader's setting: `useReducedMotion`,
 *      `prefers-reduced-motion` or `reducedMotion`. CSS and Tailwind `animate-*` classes are not
 *      checked per file: the preflight wildcard in packages/ui/styles/page/preflight.css clamps
 *      them all, and motion-contract-lock guards that wildcard.
 *   B. Every app declares its funnel. Each apps/<app>/ has an ENGAGEMENT.md with an
 *      `Activation event:` line and a `Primary CTA:` line (ENG-2, ENG-8). This is what makes a
 *      new app follow the doctrine from its first commit.
 *   D. Motion ends (ENG-78, ENG-89). No CSS `animation` or `--animate-*` declaration in
 *      packages/ui/styles or apps/<app>/ runs `infinite`: a loop stops within 5 s at a still end
 *      state. Tailwind's own spin and pulse are not declared here; they mark pending work, which
 *      WCAG 2.2.2 treats as essential, and only while it is pending.
 *   E. Motion skips layout (ENG-86). No transition in packages/ui/src or apps/<app>/src animates
 *      width, height, top, left, right or bottom (`transition-[height]`, `transition: width …`):
 *      that reflows every frame. Animate transform or opacity: scaleX/scaleY for a bar,
 *      grid-template-rows 0fr→1fr for a disclosure. Keyed by file, so one entry covers a file.
 *   F. Durations come from the tokens (ENG-83). No component in packages/ui/src writes a raw
 *      duration: not a Web Animations `duration: 200` (use `motionDuration(el, 'medium')`), not a
 *      Tailwind `duration-150` or `duration-[200ms]` (use `duration-(--duration-base)`), so a brand
 *      that retunes `--duration-*` retimes every component. Keyed by file, like E.
 *   G. The primary CTA is marked (ENG-2). Each app with an ENGAGEMENT.md puts
 *      `data-cta="primary"` on the action its "Primary CTA:" line names, and no file marks two.
 *   C. Every rule is sourced. Each `| ENG-n |` row names a source year, or says plainly that it is
 *      an unsourced inference (`| inference | hypothesis |`), and
 *      the IDs run 1..N with no gap or repeat.
 *
 * Known gaps are listed in scripts/check-engagement.allow.json, each pointing at its line in
 * docs/intents/engagement-doctrine/gaps.md. An entry that no longer fails is stale and fails the
 * check, so the list only shrinks.
 *
 *   node scripts/check-engagement.mjs [--root <dir>]
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const argRoot = process.argv.indexOf("--root");
const ROOT =
  argRoot > -1
    ? path.resolve(process.argv[argRoot + 1])
    : path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const SKIP_DIRS = new Set([
  "node_modules",
  "dist",
  ".next",
  "out",
  ".turbo",
  "coverage",
  "storybook-static",
]);
const JS_MOTION =
  /requestAnimationFrame\(|from ['"](?:motion|motion\/react|framer-motion)['"]|\.animate\(\s*[[{]/;
const READS_SETTING = /useReducedMotion|prefers-reduced-motion|reducedMotion/;

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name) || name.startsWith(".")) continue;
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (
      /\.(tsx?|jsx?|mjs)$/.test(name) &&
      !/\.(test|spec|stories)\.[jt]sx?$/.test(name)
    )
      out.push(p);
  }
  return out;
}

const rel = (p) => path.relative(ROOT, p).split(path.sep).join("/");
const apps = existsSync(path.join(ROOT, "apps"))
  ? readdirSync(path.join(ROOT, "apps")).filter((a) =>
      statSync(path.join(ROOT, "apps", a)).isDirectory(),
    )
  : [];

const failures = new Map(); // key -> message

// A. JS-driven motion must read the reduced-motion setting.
for (const base of ["packages/ui/src", ...apps.map((a) => `apps/${a}/src`)]) {
  for (const file of walk(path.join(ROOT, base))) {
    const src = readFileSync(file, "utf8");
    if (JS_MOTION.test(src) && !READS_SETTING.test(src)) {
      failures.set(
        rel(file),
        "animates from JavaScript but never reads prefers-reduced-motion (ENG-75)",
      );
    }
  }
}

// E. No transition animates layout.
const LAYOUT_TRANSITION =
  /transition-\[[^\]]*\b(?:height|width|top|left|right|bottom)\b|transition(?:-property)?\s*:[^;]*\b(?:height|width|top|left|right|bottom)\b/;
for (const base of ["packages/ui/src", ...apps.map((a) => `apps/${a}/src`)]) {
  for (const file of walk(path.join(ROOT, base))) {
    const lines = readFileSync(file, "utf8").split("\n");
    const i = lines.findIndex((line) => LAYOUT_TRANSITION.test(line));
    if (i > -1)
      failures.set(
        `${rel(file)} [E]`,
        `line ${i + 1} transitions a layout property; animate transform or opacity (ENG-86)`,
      );
  }
}

// F. Durations come from the motion tokens.
const RAW_DURATION = /(?<![-\w])duration:\s*\d|\bduration-(?:\[\d|[1-9]\d*\b)/;
for (const file of walk(path.join(ROOT, "packages/ui/src"))) {
  const lines = readFileSync(file, "utf8").split("\n");
  const i = lines.findIndex((line) => RAW_DURATION.test(line));
  if (i > -1)
    failures.set(
      `${rel(file)} [F]`,
      `line ${i + 1} writes a raw duration; use motionDuration() or duration-(--duration-*) (ENG-83)`,
    );
}

// D. No infinite CSS animation.
const INFINITE =
  /(?:^|[\s;{])(?:animation|--animate-[\w-]+)\s*:[^;]*\binfinite\b/;
function walkCss(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    // public/ holds the registry's generated copy of packages/ui/styles, checked at its source.
    if (SKIP_DIRS.has(name) || name === "public" || name.startsWith("."))
      continue;
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) walkCss(p, out);
    else if (name.endsWith(".css")) out.push(p);
  }
  return out;
}
for (const base of ["packages/ui/styles", ...apps.map((a) => `apps/${a}`)]) {
  for (const file of walkCss(path.join(ROOT, base))) {
    readFileSync(file, "utf8")
      .split("\n")
      .forEach((line, i) => {
        if (INFINITE.test(line))
          failures.set(
            `${rel(file)}:${i + 1}`,
            "animation runs infinite; stop within 5 s at a still end state (ENG-78, ENG-89)",
          );
      });
  }
}

// B. Every app declares its activation event and primary CTA.
for (const app of apps) {
  const doc = `apps/${app}/ENGAGEMENT.md`;
  const abs = path.join(ROOT, doc);
  const text = existsSync(abs) ? readFileSync(abs, "utf8") : "";
  const missing = ["Activation event:", "Primary CTA:"].filter(
    (k) => !text.includes(k),
  );
  if (missing.length)
    failures.set(doc, `missing ${missing.join(" and ")} (ENG-2, ENG-8)`);
}

// G. Each app that declares a primary CTA marks it: at least one `data-cta="primary"` in its src,
// and no file marks two (ENG-2).
const CTA = /data-cta=["'{]+primary["'}]+/g;
for (const app of apps) {
  if (!existsSync(path.join(ROOT, `apps/${app}/ENGAGEMENT.md`))) continue; // B reports it
  let marked = 0;
  for (const f of walk(path.join(ROOT, "apps", app, "src"))) {
    const n = (readFileSync(f, "utf8").match(CTA) || []).length;
    marked += n;
    if (n > 1)
      failures.set(
        `${rel(f)} [G]`,
        `marks ${n} primary CTAs; a page has exactly one (ENG-2)`,
      );
  }
  if (!marked)
    failures.set(
      `apps/${app} [G]`,
      'marks no primary CTA; put data-cta="primary" on the action ENGAGEMENT.md names (ENG-2)',
    );
}

// C. Every ENG rule names a year, and the IDs are 1..N.
const doctrine = "docs/philosophies/ENGAGEMENT_PHILOSOPHY.md";
if (existsSync(path.join(ROOT, doctrine))) {
  const rows = readFileSync(path.join(ROOT, doctrine), "utf8")
    .split("\n")
    .filter((l) => /^\|\s*ENG-\d+\s*\|/.test(l));
  if (!rows.length) failures.set(doctrine, "has no `| ENG-n |` rule rows");
  rows.forEach((row, i) => {
    const id = Number(row.match(/ENG-(\d+)/)[1]);
    if (id !== i + 1)
      failures.set(
        `${doctrine}#ENG-${id}`,
        `expected ENG-${i + 1} here: IDs must run 1..N`,
      );
    else if (
      !/\b(19|20)\d{2}\b|\|\s*inference\s*\|\s*hypothesis\s*\|/.test(row)
    )
      failures.set(
        `${doctrine}#ENG-${id}`,
        "names no source year and is not marked inference/hypothesis",
      );
  });
} else {
  failures.set(doctrine, "is missing");
}

// Known gaps: listed ones are expected to fail; a listed one that passes is stale.
const allowPath = path.join(ROOT, "scripts/check-engagement.allow.json");
const allow = existsSync(allowPath)
  ? JSON.parse(readFileSync(allowPath, "utf8"))
  : {};
const errors = [];
for (const [key, msg] of failures)
  if (!(key in allow)) errors.push(`${key}: ${msg}`);
for (const key of Object.keys(allow)) {
  if (!failures.has(key))
    errors.push(
      `${key}: listed in check-engagement.allow.json but passes now; remove the entry`,
    );
}

if (errors.length) {
  console.error(
    `check-engagement: ${errors.length} problem(s)\n  ${errors.join("\n  ")}`,
  );
  process.exit(1);
}
console.log(
  `check-engagement: ok (${failures.size} known gap(s) in check-engagement.allow.json)`,
);
