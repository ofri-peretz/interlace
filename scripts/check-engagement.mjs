#!/usr/bin/env node
/**
 * Engagement doctrine gate (docs/philosophies/ENGAGEMENT_PHILOSOPHY.md).
 *
 *   A. Reduced motion (ENG-75, ENG-87). A source file that animates from JavaScript (requestAnimationFrame,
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
 *      that retunes `--duration-*` retimes every component. Also no CSS string with a raw time
 *      (`animation:x 180ms`, `transition-duration:200ms`); use `var(--duration-*)`. Keyed by file, like E.
 *   J. Pointer feedback is fast (ENG-84). In packages/ui/src, a `duration-(--duration-medium|slow|
 *      ambient)` within two lines of a `hover:` or `active:` variant fails: feedback a reader
 *      triggers many times a session runs on `--duration-base` (150 ms) or faster.
 *   N. Every button shows it was pressed (ENG-16). Each raw `<button` in packages/ui/src carries
 *      an `active:` style in its tag, or `buttonVariants(`, or names a constant defined in the same
 *      file whose value has one (directly or through one more constant). xy-chart.tsx is out of
 *      scope while the redesign owns it. Keyed by file.
 *   Z. A press eases (ENG-16, ENG-84). An element in packages/ui/src whose classes (its tag plus
 *      same-file constants it names) scale on `active:` also transitions `scale` (Tailwind 4 compiles
 *      `scale-*` to the `scale` property, not `transform`), so the press reads as motion, not a snap. xy-chart.tsx is out of scope. Keyed by file.
 *   O. A failed load can be retried (ENG-18). A file in packages/ui/src whose error branch is a
 *      panel (`data-state="error"` with `role="alert"`) renders `onClick={onRetry}`. Inline glyph
 *      errors (a sparkline cell) carry no alert and leave the retry to their container. Keyed by
 *      file.
 *   P. Easing comes from the tokens (ENG-77). No file in packages/ui/src outside
 *      lib/motion-token.ts types a `cubic-bezier(`, a Web Animations `easing: 'ease…'`, or a
 *      Tailwind `ease-in`/`ease-out`/`ease-in-out` class; use motionEase() or `ease-enter`,
 *      `ease-exit`, `ease-move`. `linear` stays: a constant-speed loop has no token. Comment lines
 *      are skipped. Keyed by file.
 *   Q. Durations stay in the band (ENG-76). The fast, base, medium and slow tokens in
 *      packages/ui/styles/structure/motion.css sit in 100-500 ms, and no file in packages/ui/src
 *      multiplies a non-ambient motionDuration() by a factor above 1, which would leave the band
 *      while still reading a token. Ambient loops are exempt. A `trail` (decoration that follows
 *      in-band feedback, e.g. a reaction float) is exempt too, but a file that reads it must also
 *      read useReducedMotion, so a trail never plays with motion off (G10). Keyed by file.
 *   S. Sort state is stated (ENG-28). A file in packages/ui/src that sets `aria-sort` on a
 *      header also renders a `*-sort-state` slot, the caption line that says "Sorted by X,
 *      descending" or "Default order: …", so the order is readable without hunting headers.
 *      Keyed by file.
 *   T. No-results echoes the query (ENG-17). No file in packages/ui/src defaults
 *      `emptyMessage` to a fixed string; the default is a function of the query, so the empty
 *      state says what found nothing. Comment lines are skipped. Keyed by file.
 *   U. Empty waits for the load (ENG-13). A file in packages/ui/src that declares an
 *      `emptyMessage` prop also declares a `loading` prop, so "No results" never renders while
 *      the list is still arriving. Keyed by file.
 *   R. Serious surfaces stay plain (ENG-21). A file in packages/ui/src named for an error,
 *      alert, advisory, deprecation, billing or not-found surface imports no delight effect
 *      (celebrate, sheen, sparkle-like effects under effects/) and carries no playful copy
 *      ("oops", "whoops", "uh-oh", "yikes", or a celebration emoji). Keyed by file.
 *   K. Keyboard opens are instant (ENG-85). When a component in packages/ui/src animates on
 *      `data-open` or `data-closed`, packages/ui/styles/page/preflight.css carries the clamp that
 *      drops those animations while a keyboard-focused element is on the page
 *      (`:root:has(:focus-visible)`).
 *   M. Animations are interruptible (ENG-91). Each primitive in packages/ui/src/primitives that
 *      animates on `data-open` or `data-closed` has a story in apps/storybook/src/stories/primitives
 *      whose play opens and closes it at once and asserts the closed end state, naming `ENG-91`.
 *   L. Every play() passes under reduced motion (ENG-88). When Storybook has a test-runner, it
 *      emulates `prefers-reduced-motion: reduce` under SB_REDUCED_MOTION, and ci.yml runs that
 *      pass over every story with a play function (`--includeTags play-fn`).
 *   G. The primary CTA is marked (ENG-2). Each app with an ENGAGEMENT.md puts
 *      `data-cta="primary"` on the action its "Primary CTA:" line names, and no file marks two.
 *   C. Every rule is sourced. Each `| ENG-n |` row names a source year, or says plainly that it is
 *      an unsourced inference (`| inference | hypothesis |`), and
 *      the IDs run 1..N with no gap or repeat.
 *
 *   AE. Every motion token is documented (ENG-92). Each `--ease-*`, `--duration-*` and `--animate-*`
 *      token declared in packages/ui/styles/structure/motion.css has a row in the token table of
 *      docs/philosophies/MOTION_PHILOSOPHY.md, the table whose header names `Pausable` and
 *      `Reduced motion`, with both cells filled.
 *
 *   AF. Expressive motion stays out of productive surfaces (ENG-93). A packages/ui/src file whose
 *      name says table, menu, select, combobox, command, input, field, form, checkbox, radio,
 *      switch, slider, textarea, choice, otp or toggle uses no `animate-bounce`, no spring, no
 *      overshooting `cubic-bezier` (a y control point outside 0..1) and no large scale: `scale-`,
 *      `zoom-in-` or `zoom-out-` below 90 or above 104. Press feedback at 95..99 is productive.
 *
 *   AG. Nothing flashes (ENG-90). An animation in packages/ui (a CSS `animation:` or `--animate-*`
 *      declaration, or an arbitrary `animate-[…]` / `[animation:…]` class) that repeats (`infinite`
 *      or a count above 1) has a cycle of at least 333ms, so no more than 3 flashes per second.
 *      A packages/ui/src string that pairs a repeating `animate-pulse|ping|bounce` with a
 *      destructive or red color fails: no saturated red flash.
 *
 *   AH. Return is earned by utility, not habit hooks (ENG-33). No packages/ui source carries a
 *      streak, a visit-frequency badge or a variable reward: `currentStreak`/`streakDays`-style
 *      identifiers, or copy such as "day streak", "days in a row", "daily bonus", "login reward",
 *      "mystery reward". A meteor `streak` in the starfield is not a habit hook and passes.
 *      packages/ui/src/games/ is out of scope: a daily game's Streak (rest days, shields) is
 *      the game itself, opted into by the player, not a return lever on a utility surface.
 *
 *   AI. Copy credits the reader, not the product (ENG-31). No packages/ui source line outside a
 *      comment carries a product boast: "blazing fast", "world-class", "best-in-class",
 *      "revolutionary", "cutting-edge", "game-changing", "next-gen", "industry-leading",
 *      "unparalleled", "supercharge". Comments may name the words (this one does).
 *
 *   AJ. No bare error codes in UI copy (ENG-3). A JSX text node, or a title/description/message/
 *      label/children string attribute, in packages/ui/src never shows a raw code (ENOENT,
 *      EACCES, ECONNREFUSED, ETIMEDOUT, ERR_*, "Error 500", "error code 42") to the reader. Say what
 *      happened in ecosystem words; keep the code in logs or a details disclosure.
 *
 *   AK. Legend toggles are real toggle buttons (ENG-70). An element in packages/ui/src whose
 *      data-slot names a legend and that takes onClick is a <button type="button"> with
 *      aria-pressed, so Enter and Space work and the pinned state is announced, not only drawn.
 *
 *   AL. Tooltips stay hoverable (ENG-68, WCAG 1.4.13). No file in packages/ui/src passes
 *      `disableHoverablePopup`, and no `role="tooltip"` element or `*.Popup` with a tooltip
 *      data-slot carries `pointer-events-none`: a reader must be able to move onto the bubble
 *      without it vanishing. A pointer-following readout that is aria-hidden is not a tooltip.
 *
 *   H. The catalogue is honest about what is checked. A rule whose Check column says `auto` is
 *      named (`ENG-n`) in a check: a scripts/check-*.mjs file, or a test, spec or story file under
 *      packages/ or apps/. A rule not yet checked says `planned (<slug>)`, and
 *      docs/intents/<slug>/intent.md exists; otherwise `review`. Prose that embeds the catalogue
 *      (the Storybook philosophy .mdx pages) does not count as a check.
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

// Every file under dir, skipping build output; walk() above keeps only non-test sources.
function walkAll(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name) || name.startsWith(".")) continue;
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) walkAll(p, out);
    else out.push(p);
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
const RAW_DURATION =
  /(?<![-\w])duration:\s*\d|\bduration-(?:\[\d|[1-9]\d*\b)|\b(?:animation|transition):\s*[a-z][-\w]*\s+[1-9]\d*m?s\b|\b(?:animation|transition)-duration:\s*[1-9]\d*m?s\b/;
for (const file of walk(path.join(ROOT, "packages/ui/src"))) {
  const lines = readFileSync(file, "utf8").split("\n");
  const i = lines.findIndex((line) => RAW_DURATION.test(line));
  if (i > -1)
    failures.set(
      `${rel(file)} [F]`,
      `line ${i + 1} writes a raw duration; use motionDuration() or duration-(--duration-*) (ENG-83)`,
    );
}

// K. A popup opened or closed from the keyboard does not animate (ENG-85).
const POPUP_ANIMATION = /data-(?:\[open\]|open|\[closed\]|closed):animate-/;
const KEYBOARD_CLAMP = /:root:has\(:focus-visible\)\s*:is\(\[data-open\],\s*\[data-closed\]\)\s*\{[^}]*animation:\s*none/;
const preflight = path.join(ROOT, "packages/ui/styles/page/preflight.css");
const animated = walk(path.join(ROOT, "packages/ui/src")).find((file) =>
  POPUP_ANIMATION.test(readFileSync(file, "utf8")),
);
if (animated && !(existsSync(preflight) && KEYBOARD_CLAMP.test(readFileSync(preflight, "utf8"))))
  failures.set(
    "packages/ui/styles/page/preflight.css [K]",
    `${rel(animated)} animates popups on open/close, and preflight has no :root:has(:focus-visible) clamp (ENG-85)`,
  );

// M. Opened and closed at once, a popup ends closed (ENG-91).
// ponytail: checks the play names ENG-91, not what it asserts; review reads the step.
const stories = path.join(ROOT, "apps/storybook/src/stories/primitives");
if (existsSync(stories))
  for (const file of walk(path.join(ROOT, "packages/ui/src/primitives"))) {
    if (!POPUP_ANIMATION.test(readFileSync(file, "utf8"))) continue;
    const name = path.basename(file).replace(/\.tsx?$/, "").replace(/(?:^|-)(\w)/g, (_, c) => c.toUpperCase());
    const story = path.join(stories, `${name}.stories.tsx`);
    if (!existsSync(story) || !readFileSync(story, "utf8").includes("ENG-91"))
      failures.set(
        `${rel(story)} [M]`,
        `${rel(file)} animates on open/close; no play opens and closes it at once (ENG-91)`,
      );
  }

// L. Every play() also passes under reduced motion (ENG-88).
const runner = path.join(ROOT, "apps/storybook/.storybook/test-runner.ts");
if (existsSync(runner)) {
  const ci = path.join(ROOT, ".github/workflows/ci.yml");
  const ciText = existsSync(ci) ? readFileSync(ci, "utf8") : "";
  if (!/reducedMotion:\s*'reduce'/.test(readFileSync(runner, "utf8")))
    failures.set(`${rel(runner)} [L]`, "no reduced-motion mode: emulateMedia({ reducedMotion: 'reduce' }) (ENG-88)");
  if (!/SB_REDUCED_MOTION[\s\S]*?test-storybook[^\n]*--includeTags play-fn/.test(ciText))
    failures.set(".github/workflows/ci.yml [L]", "no SB_REDUCED_MOTION test-storybook pass over play-fn stories (ENG-88)");
}

// J. Hover and press feedback is at most --duration-base (ENG-84).
// ponytail: a ±2-line window, not a class-string parse; toggles are left to review.
const SLOW_DURATION = /duration-\(--duration-(?:medium|slow|ambient)\)/;
const POINTER_VARIANT = /(?:^|[\s"'`:])(?:group-|peer-)?(?:hover|active):/;
for (const file of walk(path.join(ROOT, "packages/ui/src"))) {
  const lines = readFileSync(file, "utf8").split("\n");
  const i = lines.findIndex(
    (line, n) =>
      SLOW_DURATION.test(line) &&
      POINTER_VARIANT.test(lines.slice(Math.max(0, n - 2), n + 3).join("\n")),
  );
  if (i > -1)
    failures.set(
      `${rel(file)} [J]`,
      `line ${i + 1} gives hover/press feedback a duration over 150 ms; use duration-(--duration-base) (ENG-84)`,
    );
}

// O. A failed load can be retried (ENG-18).
for (const file of walk(path.join(ROOT, "packages/ui/src"))) {
  if (!file.endsWith(".tsx") || file.endsWith("xy-chart.tsx")) continue;
  const src = readFileSync(file, "utf8");
  if (/data-state="error"/.test(src) && /role="alert"/.test(src) && !/onClick=\{onRetry\}/.test(src))
    failures.set(
      `${rel(file)} [O]`,
      "error panel has no Retry; accept onRetry and render a Retry button (ENG-18)",
    );
}

// AC. A data component shows every state in Storybook (ENG-12): a component with a `loading`
// prop that renders an `-empty` slot has Loading and Empty stories, and Error (or FetchFailed) when it takes `error`.
// ponytail: matches export names, not what the story renders; review reads the story.
const allStories = walkAll(path.join(ROOT, "apps/storybook/src/stories")).filter((f) => f.endsWith(".stories.tsx"));
const STATE_STORIES = { Loading: /Loading/, Empty: /Empty/, Error: /Error|Fail/ };
for (const file of walk(path.join(ROOT, "packages/ui/src"))) {
  if (!file.endsWith(".tsx") || file.endsWith("xy-chart.tsx")) continue;
  const src = readFileSync(file, "utf8");
  if (!/^\s+loading\??:/m.test(src) || !/data-slot="[\w-]+-empty"/.test(src)) continue;
  const name = path.basename(file, ".tsx").replace(/(?:^|-)(\w)/g, (_, c) => c.toUpperCase());
  const story = allStories.find((f) => path.basename(f) === `${name}.stories.tsx`);
  const exports = story ? [...readFileSync(story, "utf8").matchAll(/export const (\w+)/g)].map((m) => m[1]) : [];
  const states = Object.keys(STATE_STORIES).filter((k) => k !== "Error" || /^\s+error\??:/m.test(src));
  const missing = states.filter((k) => !exports.some((e) => STATE_STORIES[k].test(e)));
  if (missing.length)
    failures.set(
      `${rel(file)} [AC]`,
      `renders loading and empty states but ${story ? rel(story) : "has no story file and"} has no ${missing.join(", ")} story (ENG-12)`,
    );
}

// AD. An interactive component tests its primary path (ENG-81): a component with a click, key or
// pointer handler has a story with a `play()` step.
// ponytail: proves a play() exists, not that it covers the primary path; review reads it.
for (const file of walk(path.join(ROOT, "packages/ui/src"))) {
  if (!file.endsWith(".tsx") || file.endsWith("xy-chart.tsx")) continue;
  const code = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
  if (!/\son(?:Click|KeyDown|PointerDown)=\{/.test(code)) continue;
  const name = path.basename(file, ".tsx").replace(/(?:^|-)(\w)/g, (_, c) => c.toUpperCase());
  const story = allStories.find((f) => path.basename(f) === `${name}.stories.tsx`);
  if (story && !/\bplay:\s*async/.test(readFileSync(story, "utf8")))
    failures.set(`${rel(file)} [AD]`, `has event handlers but ${rel(story)} has no play() story (ENG-81)`);
}

// AE. Every motion token is documented with purpose, pausability and reduced-motion behavior (ENG-92).
// Skipped where the doc is absent (rule fixtures); motion-contract-lock fails the real repo without it.
const MOTION_CSS = path.join(ROOT, "packages/ui/styles/structure/motion.css");
const MOTION_DOC = path.join(ROOT, "docs/philosophies/MOTION_PHILOSOPHY.md");
if (existsSync(MOTION_CSS) && existsSync(MOTION_DOC)) {
  const declared = new Set([...readFileSync(MOTION_CSS, "utf8").matchAll(/^\s*(--(?:ease|duration|animate)-[\w-]+):/gm)].map((m) => m[1]));
  const lines = readFileSync(MOTION_DOC, "utf8").split("\n");
  const cells = (l) => l.split("|").slice(1, -1).map((c) => c.trim());
  const head = lines.findIndex((l) => /^\|.*Pausable.*\|/.test(l) && /Reduced motion/.test(l));
  const rows = new Map();
  if (head >= 0) {
    const cols = cells(lines[head]);
    const [p, r] = [cols.indexOf("Pausable"), cols.indexOf("Reduced motion")];
    for (const l of lines.slice(head + 2)) {
      if (!l.startsWith("|")) break;
      const c = cells(l);
      const token = /`(--[\w-]+)`/.exec(c[0])?.[1];
      if (token) rows.set(token, Boolean(c[p]) && Boolean(c[r]));
    }
  }
  for (const token of declared)
    if (!rows.get(token))
      failures.set(
        `packages/ui/styles/structure/motion.css ${token} [AE]`,
        "has no MOTION_PHILOSOPHY.md token row with its Pausable and Reduced motion cells filled (ENG-92)",
      );
}

// AF. Expressive motion (bounce, spring, overshoot, large scale) stays out of tables, menus and forms (ENG-93).
const PRODUCTIVE =
  /(^|-)(table|menu|select|combobox|command|input|field|form|checkbox|radio|switch|slider|textarea|choice|otp|toggle)s?(-|\.)/;
const EXPRESSIVE = [
  [/\banimate-bounce\b/, "animate-bounce"],
  [/\bspring\b/i, "a spring"],
  [/(?<![\w-])(?:scale|zoom-in|zoom-out)-(\d+)\b/g, "a large scale", (n) => n < 90 || n > 104],
  [/cubic-bezier\(\s*[\d.]+\s*,\s*(-?[\d.]+)\s*,\s*[\d.]+\s*,\s*(-?[\d.]+)\s*\)/g, "an overshooting cubic-bezier", (a, b) => a < 0 || a > 1 || b < 0 || b > 1],
];
for (const file of walk(path.join(ROOT, "packages/ui/src"))) {
  if (!PRODUCTIVE.test(path.basename(file))) continue;
  const text = readFileSync(file, "utf8");
  for (const [re, what, bad] of EXPRESSIVE) {
    const hit = bad
      ? [...text.matchAll(re)].find((m) => bad(...m.slice(1).map(Number)))
      : re.exec(text);
    if (hit)
      failures.set(
        `${rel(file)} [AF]`,
        `uses ${what} (\`${hit[0]}\`); tables, menus and form states use productive motion only (ENG-93)`,
      );
  }
}

// AG. Nothing flashes more than 3 times per second; no saturated red flash (ENG-90).
const ms = (t) => parseFloat(t) * (t.endsWith("ms") ? 1 : 1000);
function flashes(value) {
  const v = value.replace(/_/g, " ");
  const count = /\binfinite\b/.test(v) ? Infinity : Math.max(1, ...[...v.matchAll(/(?<![\w.-])(\d+(?:\.\d+)?)(?![\w.%])/g)].map((m) => +m[1]));
  const cycle = /(\d*\.?\d+)(ms|s)\b/.exec(v);
  return count > 1 && cycle && ms(cycle[1] + cycle[2]) < 333 ? cycle[0] : null;
}
const ANIMATION_VALUE = [
  /(?:^|[;{\s])(?:animation|--animate-[\w-]+)\s*:\s*([^;}]+)/g,
  /\banimate-\[([^\]]+)\]/g,
  /\[animation:([^\]]+)\]/g,
];
const RED_FLASH = /\banimate-(?:pulse|ping|bounce)\b[^'"`]*\b(?:bg|text|border|fill|stroke|ring)-(?:destructive|red-\d+)|\b(?:bg|text|border|fill|stroke|ring)-(?:destructive|red-\d+)[^'"`]*\banimate-(?:pulse|ping|bounce)\b/;
for (const file of [...walk(path.join(ROOT, "packages/ui/src")), ...walkCss(path.join(ROOT, "packages/ui/styles"))]) {
  const text = readFileSync(file, "utf8");
  for (const re of ANIMATION_VALUE)
    for (const m of text.matchAll(re)) {
      const fast = flashes(m[1]);
      if (fast)
        failures.set(`${rel(file)} [AG]`, `repeats an animation every ${fast} (\`${m[1].trim()}\`); a cycle under 333ms flashes more than 3 times per second (ENG-90)`);
    }
  const red = RED_FLASH.exec(text);
  if (red) failures.set(`${rel(file)} [AG] red`, `pairs a repeating animation with a red or destructive color (\`${red[0]}\`); no saturated red flash (ENG-90)`);
}

// AH. No streaks, visit-frequency badges or variable rewards (ENG-33).
const HABIT_HOOK = /\b(?:current|login|visit|daily|day|longest)Streak\b|\bstreak(?:Days|Count|Freeze|Length)\b|\bdays?[- ]streak\b|\byour streak\b|\bdays? in a row\b|\b(?:daily|login|check-?in) (?:bonus|reward|streak)\b|\b(?:mystery|surprise|random) (?:reward|prize|bonus)\b|\bvisits?[- ]badge\b/i;
for (const file of walk(path.join(ROOT, "packages/ui/src"))) {
  if (rel(file).startsWith("packages/ui/src/games/")) continue;
  const hit = HABIT_HOOK.exec(readFileSync(file, "utf8"));
  if (hit)
    failures.set(`${rel(file)} [AH]`, `carries a habit hook (\`${hit[0]}\`); return is earned by saved work, badges and opt-in alerts, never streaks or variable rewards (ENG-33)`);
}

// AI. No product boasts in UI copy (ENG-31).
const BOAST = /\b(?:blazing(?:ly)?[- ]fast|world[- ]class|best[- ]in[- ]class|revolutionary|cutting[- ]edge|game[- ]chang(?:er|ing)|next[- ]gen(?:eration)?|industry[- ]leading|unparalleled|supercharg(?:e|ed|es))\b/i;
for (const file of walk(path.join(ROOT, "packages/ui/src"))) {
  const lines = readFileSync(file, "utf8").split("\n");
  const i = lines.findIndex((l) => !/^\s*(?:\*|\/\/|\/\*)/.test(l) && BOAST.test(l));
  if (i >= 0)
    failures.set(`${rel(file)} [AI]`, `line ${i + 1} boasts (\`${BOAST.exec(lines[i])[0]}\`); copy credits the reader's competence, not the product (ENG-31)`);
}

// AJ. No bare error codes in UI copy (ENG-3).
const BARE_CODE = /\b(?:E(?:NOENT|ACCES|PERM|EXIST|CONNREFUSED|CONNRESET|TIMEDOUT|NOTFOUND|AI_AGAIN)|ERR_[A-Z0-9_]+)\b|\b[Ee]rror(?: code)?:? ?\d{2,}\b/;
const COPY_SLOT = new RegExp(`(?<![=-])>[^<>{}]*(?:${BARE_CODE.source})[^<>{}]*<|\\b(?:title|description|message|label|children)=["'][^"']*(?:${BARE_CODE.source})`);
for (const file of walk(path.join(ROOT, "packages/ui/src"))) {
  const lines = readFileSync(file, "utf8").split("\n");
  const i = lines.findIndex((l) => !/^\s*(?:\*|\/\/|\/\*)/.test(l) && COPY_SLOT.test(l));
  if (i >= 0)
    failures.set(`${rel(file)} [AJ]`, `line ${i + 1} shows a bare error code (\`${BARE_CODE.exec(lines[i])[0]}\`); say what happened in ecosystem words (ENG-3)`);
}

// AK. Legend toggles are real toggle buttons (ENG-70).
// Reads each JSX opening tag whole, braces included, so `onClick={() => …}` doesn't end it early.
function openingTags(src) {
  const tags = [];
  for (const m of src.matchAll(/<([A-Za-z][\w.]*)/g)) {
    let depth = 0, j = m.index + m[0].length;
    for (; j < src.length; j++) {
      const c = src[j];
      if (c === "{") depth++;
      else if (c === "}") depth--;
      else if (c === ">" && depth === 0) break;
    }
    tags.push({ name: m[1], attrs: src.slice(m.index + m[0].length, j), at: m.index });
  }
  return tags;
}
for (const file of walk(path.join(ROOT, "packages/ui/src"))) {
  if (!file.endsWith(".tsx")) continue;
  const src = readFileSync(file, "utf8");
  const bad = openingTags(src).find(
    (t) => /data-slot=["'][^"']*legend/.test(t.attrs) && /\bonClick=/.test(t.attrs) &&
      !(t.name === "button" && /\baria-pressed=/.test(t.attrs) && /\btype=["']button["']/.test(t.attrs)),
  );
  if (bad)
    failures.set(`${rel(file)} [AK]`, `line ${src.slice(0, bad.at).split("\n").length}: a clickable legend entry is <${bad.name}> without type="button" and aria-pressed; make it a toggle button (ENG-70)`);
}

// AL. Tooltips stay hoverable (ENG-68, WCAG 1.4.13).
for (const file of walk(path.join(ROOT, "packages/ui/src"))) {
  if (!file.endsWith(".tsx")) continue;
  const src = readFileSync(file, "utf8");
  const bad = openingTags(src).find(
    (t) => /\bdisableHoverablePopup\b/.test(t.attrs) ||
      ((/\brole=["']tooltip["']/.test(t.attrs) || /data-slot=["'][^"']*tooltip-content/.test(t.attrs)) &&
        /\bpointer-events-none\b/.test(t.attrs)),
  );
  if (bad)
    failures.set(`${rel(file)} [AL]`, `line ${src.slice(0, bad.at).split("\n").length}: a tooltip a reader cannot hover onto; drop disableHoverablePopup / pointer-events-none (ENG-68)`);
}

// S. Sort state is stated (ENG-28).
for (const file of walk(path.join(ROOT, "packages/ui/src"))) {
  if (!file.endsWith(".tsx")) continue;
  const src = readFileSync(file, "utf8");
  if (/aria-sort=/.test(src) && !/data-slot="[\w-]*sort-state"/.test(src))
    failures.set(`${rel(file)} [S]`, "sets aria-sort but never states the order; render a sort-state line (ENG-28)");
}

// T. No-results echoes the query (ENG-17).
for (const file of walk(path.join(ROOT, "packages/ui/src"))) {
  if (!file.endsWith(".tsx")) continue;
  const lines = readFileSync(file, "utf8").split("\n").filter((l) => !/^\s*(\*|\/\/)/.test(l));
  if (lines.some((l) => /\bemptyMessage\s*=\s*['"`]/.test(l)))
    failures.set(`${rel(file)} [T]`, "defaults emptyMessage to a fixed string; echo the query instead (ENG-17)");
}

// U. Empty waits for the load (ENG-13).
for (const file of walk(path.join(ROOT, "packages/ui/src"))) {
  if (!file.endsWith(".tsx")) continue;
  const src = readFileSync(file, "utf8");
  if (/\bemptyMessage\??:/.test(src) && !/\bloading\??:/.test(src))
    failures.set(`${rel(file)} [U]`, "has an emptyMessage but no loading prop; no-results would show mid-load (ENG-13)");
}

// V. A destructive button asks first or can be undone, and a test says so (ENG-29).
// ponytail: checks an ENG-29 test imports the file, not what it asserts; review reads the test.
const eng29Tests = walkAll(path.join(ROOT, "packages/ui/__tests__"))
  .map((f) => readFileSync(f, "utf8"))
  .filter((src) => /ENG-29/.test(src));
for (const file of walk(path.join(ROOT, "packages/ui/src"))) {
  if (!file.endsWith(".tsx")) continue;
  const lines = readFileSync(file, "utf8").split("\n").filter((l) => !/^\s*(\*|\/\/)/.test(l));
  if (!lines.some((l) => /variant="destructive"/.test(l))) continue;
  const base = path.basename(file, ".tsx");
  const imports = (src) => [...src.matchAll(/from ['"]([^'"]+)['"]/g)].map((m) => path.basename(m[1], ".js"));
  if (!eng29Tests.some((src) => imports(src).includes(base)))
    failures.set(`${rel(file)} [V]`, "renders a destructive button that no ENG-29 test covers; confirm or undo, and test it (ENG-29)");
}

// W. One word confirms a copy everywhere: "Copied" (ENG-30 copy dictionary).
// ponytail: one dictionary entry; add verbs here when a second drifts.
for (const base of ["packages/ui/src", ...apps.map((a) => `apps/${a}/src`)]) {
  for (const file of walk(path.join(ROOT, base))) {
    for (const line of readFileSync(file, "utf8").split("\n")) {
      if (/^\s*(\*|\/\/)/.test(line)) continue;
      const said = line.match(/(['"`])(Copied[^'"`]+)\1/);
      if (said) {
        failures.set(`${rel(file)} [W]`, `says "${said[2]}" after a copy; say "Copied" (ENG-30)`);
        break;
      }
    }
  }
}

// Y. A pressed toggle shows its state without color (ENG-23): a class string that paints
// `aria-pressed:bg-*` also adds a non-color `aria-pressed:` cue (underline, weight, ring, border).
// ponytail: line-level; a cue on a separate class line reads as missing.
for (const file of walk(path.join(ROOT, "packages/ui/src"))) {
  const lines = readFileSync(file, "utf8").split("\n");
  lines.forEach((line, i) => {
    if (/aria-pressed:bg-/.test(line) && !/aria-pressed:(underline|font-|ring|border|outline)/.test(line))
      failures.set(`${rel(file)}:${i + 1} [Y]`, "pressed state shown by background color only (ENG-23)");
  });
}

// X. Animated text keeps a stable accessible text (ENG-74): a frame loop that rewrites
// textContent writes an aria-hidden layer, and an sr-only copy holds the final text.
// ponytail: file-level heuristic; per-element analysis when a file animates two texts.
for (const file of walk(path.join(ROOT, "packages/ui/src"))) {
  const src = readFileSync(file, "utf8");
  if (!/\.textContent\s*=/.test(src) || !/\b(nextFrame|frameLoop|requestAnimationFrame)\(/.test(src)) continue;
  if (!/sr-only/.test(src) || !/aria-hidden/.test(src))
    failures.set(`${rel(file)} [X]`, "animates textContent without an sr-only final text and an aria-hidden layer (ENG-74)");
}

// R. Serious surfaces stay plain (ENG-21).
const SERIOUS = /(^|[/-])(error|alert|advisory|deprecation|billing|not-found)[^/]*\.tsx$/;
const DELIGHT = /from ['"][^'"]*effects\/(celebrate|sheen|sheen-text|starfield|decode-text|split-text|rotating-text|scroll-text|light-beam|edge-glow|gradient-mesh|sky-backdrop)(\.js)?['"]/;
const PLAYFUL = /\b(oops|whoops|uh-oh|yikes)\b|[\u{1F389}\u{1F973}\u{1F38A}\u{2728}\u{1F605}\u{1F648}]/iu;
for (const file of walk(path.join(ROOT, "packages/ui/src"))) {
  if (!SERIOUS.test(rel(file))) continue;
  const lines = readFileSync(file, "utf8").split("\n");
  const i = lines.findIndex((line) => DELIGHT.test(line) || PLAYFUL.test(line));
  if (i > -1) failures.set(`${rel(file)} [R]`, `line ${i + 1} puts delight or playful copy on a serious surface (ENG-21)`);
}

// Q. Durations stay in the 100-500 ms band (ENG-76).
const motionCss = path.join(ROOT, "packages/ui/styles/structure/motion.css");
if (existsSync(motionCss))
  for (const [, name, ms] of readFileSync(motionCss, "utf8").matchAll(
    /--duration-(fast|base|medium|slow):\s*(\d+)ms/g,
  ))
    if (+ms < 100 || +ms > 500)
      failures.set(`${rel(motionCss)} [Q] ${name}`, `--duration-${name} is ${ms}ms, outside 100-500 ms (ENG-76)`);
const SCALED = /motionDuration\([^)]*'(fast|base|medium|slow)'\)\s*\*\s*([\d.]+)/;
for (const file of walk(path.join(ROOT, "packages/ui/src"))) {
  const lines = readFileSync(file, "utf8").split("\n");
  const i = lines.findIndex((line) => {
    const m = SCALED.exec(line);
    return m && +m[2] > 1;
  });
  if (i > -1)
    failures.set(
      `${rel(file)} [Q]`,
      `line ${i + 1} stretches a motion token past the 100-500 ms band; use 'slow' at most (ENG-76)`,
    );
  const src = lines.join("\n");
  if (/motionDuration\([^)]*'trail'\)|--duration-trail\)/.test(src) && !/useReducedMotion/.test(src))
    failures.set(`${rel(file)} [Q] trail`, "plays a trail without reading useReducedMotion (ENG-76, G10)");
}

// P. Easing comes from the tokens (ENG-77).
const RAW_EASE = /cubic-bezier\(|easing:\s*['"]ease|(?<![-\w(,])ease-(?:in-out|in|out)(?![-\w])/;
for (const file of walk(path.join(ROOT, "packages/ui/src"))) {
  if (file.endsWith(path.join("lib", "motion-token.ts"))) continue;
  const lines = readFileSync(file, "utf8").split("\n");
  const i = lines.findIndex((line) => !/^\s*(?:\*|\/\/)/.test(line) && RAW_EASE.test(line));
  if (i > -1)
    failures.set(
      `${rel(file)} [P]`,
      `line ${i + 1} types a raw easing; use motionEase() or ease-enter/exit/move (ENG-77)`,
    );
}

// N. Every button shows a pressed state (ENG-16).
// ponytail: reads the opening tag and same-file constants; a class built in another file needs an
// allowlist entry or an inline `active:`.
const PRESSED = /active:|buttonVariants\(|data-\[pressed/;
// True when text names a constant (or a constant built from one) whose value has a press style.
function namesPressed(text, src, depth = 2) {
  return [...text.matchAll(/\b[A-Za-z_]\w*\b/g)].some(([id]) => {
    const def = src.match(new RegExp(`\\b(?:const|let)\\s+${id}\\s*=([^;]*);`, "s"));
    return def && (PRESSED.test(def[1]) || (depth > 0 && namesPressed(def[1], src, depth - 1)));
  });
}
for (const file of walk(path.join(ROOT, "packages/ui/src"))) {
  if (!file.endsWith(".tsx") || file.endsWith("xy-chart.tsx")) continue;
  const src = readFileSync(file, "utf8");
  const bad = [];
  for (const m of src.matchAll(/<button(?=[\s>])/g)) {
    const lineNo = src.slice(0, m.index).split("\n").length;
    if (/^\s*(\*|\/\/)/.test(src.split("\n")[lineNo - 1])) continue;
    let depth = 0;
    let end = m.index;
    for (; end < src.length; end++) {
      if (src[end] === "{") depth++;
      else if (src[end] === "}") depth--;
      else if (src[end] === ">" && depth === 0) break;
    }
    const tag = src.slice(m.index, end + 1);
    if (/^<button\s*\/?>$|type="button" \/>$/.test(tag)) continue; // a render-prop default
    if (PRESSED.test(tag) || namesPressed(tag, src)) continue;
    bad.push(lineNo);
  }
  if (bad.length)
    failures.set(
      `${rel(file)} [N]`,
      `<button> on line(s) ${bad.join(", ")} has no press state; add motion-safe:active:scale-[0.97] (ENG-16)`,
    );
}

// Z. A press eases (ENG-16, ENG-84): an element whose classes scale on `active:` also transitions
// `scale`, so the press reads as motion, not a snap. Classes are read from the opening tag and
// the same-file constants it names (two levels), like N.
// ponytail: same-file only; a class built in another file needs the transition inline.
const PRESS_SCALE = /active:scale-/;
// Tailwind 4 compiles `scale-*` to the `scale` property, so `transition-[...,transform]` misses it.
const EASES_SCALE = /\btransition(?:-transform\b|-all\b|-\[[^\]]*\bscale\b[^\]]*\]|(?=[\s"'`]))/;
// AA. A hover color eases too (ENG-84): an element that changes bg, text or border color on its own
// `hover:` transitions color, on the fast token, instead of snapping. Same element scan as Z.
const HOVER_COLOR = /(?<![\w-])hover:(?:bg|text|border)-/;
const EASES_COLOR = /\btransition(?:-colors\b|-all\b|-\[[^\]]*\b(?:color|background-color|border-color)\b[^\]]*\]|(?=[\s"'`]))/;
function classesOf(text, src, depth = 2) {
  let out = text;
  for (const [id] of text.matchAll(/\b[A-Za-z_]\w*\b/g)) {
    const def = src.match(new RegExp(`\\b(?:const|let)\\s+${id}\\s*=([^;]*);`, "s"));
    if (def) out += " " + (depth > 0 ? classesOf(def[1], src, depth - 1) : def[1]);
  }
  return out;
}
for (const file of walk(path.join(ROOT, "packages/ui/src"))) {
  if (!file.endsWith(".tsx") || file.endsWith("xy-chart.tsx")) continue;
  const src = readFileSync(file, "utf8");
  const lines = src.split("\n");
  const bad = [];
  const snaps = [];
  for (const m of src.matchAll(/<[A-Za-z][\w.]*(?=\s)/g)) {
    const lineNo = src.slice(0, m.index).split("\n").length;
    if (/^\s*(\*|\/\/)/.test(lines[lineNo - 1])) continue;
    let depth = 0;
    let end = m.index;
    for (; end < src.length; end++) {
      if (src[end] === "{") depth++;
      else if (src[end] === "}") depth--;
      else if (src[end] === ">" && depth === 0 && src[end - 1] !== "=") break;
    }
    const classes = classesOf(src.slice(m.index, end + 1), src);
    if (PRESS_SCALE.test(classes) && !EASES_SCALE.test(classes)) bad.push(lineNo);
    if (HOVER_COLOR.test(classes) && !EASES_COLOR.test(classes)) snaps.push(lineNo);
  }
  if (bad.length)
    failures.set(
      `${rel(file)} [Z]`,
      `press scale on line(s) ${bad.join(", ")} snaps; transition scale (e.g. transition-[background-color,scale] duration-(--duration-fast)) (ENG-84)`,
    );
  if (snaps.length)
    failures.set(
      `${rel(file)} [AA]`,
      `hover color on line(s) ${snaps.join(", ")} snaps; add transition-colors duration-(--duration-fast) (ENG-84)`,
    );
}

// I. A component with an exit state leaves on the exit curve, never slower than it enters (ENG-82).
// ponytail: per file, not per element; split the class string if a file mixes unrelated surfaces.
const EXIT_STATE = /data-(?:ending-style|\[ending-style\]|\[closed\])/;
const RANK = { fast: 1, base: 2, medium: 3, slow: 4, ambient: 5 };
const DUR = /(\S*?)duration-\(--duration-(\w+)\)/g;
for (const file of walk(path.join(ROOT, "packages/ui/src"))) {
  const src = readFileSync(file, "utf8");
  if (!EXIT_STATE.test(src) || !/\bease-enter\b/.test(src)) continue;
  if (!/\bease-exit\b/.test(src))
    failures.set(
      `${rel(file)} [I]`,
      "has an exit state but leaves on ease-enter; add an ease-exit for the exit (ENG-82)",
    );
  let enter = 0,
    exit = 0;
  for (const [, prefix, name] of src.matchAll(DUR)) {
    const r = RANK[name] ?? 0;
    if (EXIT_STATE.test(prefix)) exit = Math.max(exit, r);
    else enter = Math.max(enter, r);
  }
  if (exit > enter)
    failures.set(
      `${rel(file)} [I2]`,
      "exits slower than it enters; an exit duration is never longer than the enter (ENG-82)",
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

// H. An `auto` rule is named in a check; a `planned (<slug>)` rule points at an intent.
if (existsSync(path.join(ROOT, doctrine))) {
  const CHECK_FILE = /\.(test|spec|stories)\.[jt]sx?$/;
  const checks = [
    ...walkAll(path.join(ROOT, "scripts")).filter(
      (f) =>
        // The gate's own test names rules in fixtures; it tests the gate, not the rules.
        /check-[^/]*\.mjs$/.test(f) && !f.endsWith("check-engagement.test.mjs"),
    ),
    ...walkAll(path.join(ROOT, "packages")).filter((f) => CHECK_FILE.test(f)),
    ...walkAll(path.join(ROOT, "apps")).filter((f) => CHECK_FILE.test(f)),
  ];
  const named = new Set();
  for (const f of checks)
    for (const m of readFileSync(f, "utf8").matchAll(/ENG-(\d+)(?!\d)/g))
      named.add(Number(m[1]));
  for (const row of readFileSync(path.join(ROOT, doctrine), "utf8").split(
    "\n",
  )) {
    const m = row.match(/^\|\s*ENG-(\d+)\s*\|/);
    if (!m) continue;
    const id = Number(m[1]);
    const cells = row
      .split("|")
      .map((c) => c.trim())
      .filter(Boolean);
    const check = cells[cells.length - 1];
    const key = `${doctrine}#ENG-${id} [H]`;
    const planned = check.match(/^planned \(([a-z0-9-]+)\)( \+ review)?$/);
    if (/^auto( \+ review)?$/.test(check)) {
      if (!named.has(id))
        failures.set(
          key,
          `says auto but no check names ENG-${id}; write the check or mark it planned (<intent>)`,
        );
    } else if (planned) {
      if (!existsSync(path.join(ROOT, "docs/intents", planned[1], "intent.md")))
        failures.set(
          key,
          `planned (${planned[1]}) has no docs/intents/${planned[1]}/intent.md`,
        );
    } else if (check !== "review")
      failures.set(
        key,
        `Check column "${check}" is not auto, review or planned (<intent>)`,
      );
  }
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
