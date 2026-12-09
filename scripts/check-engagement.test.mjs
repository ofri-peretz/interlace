// node --test scripts/check-engagement.test.mjs
// Each rule of check-engagement.mjs fails on a fixture that breaks it, and passes once fixed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "check-engagement.mjs",
);
const DOCTRINE =
  "| ENG-1 | rule | Nielsen 1994 | verified | review |\n| ENG-2 | rule | inference | hypothesis | review |\n";
const APP = "Activation event: x\n\nPrimary CTA: y\n";

function fixture(files) {
  const root = mkdtempSync(path.join(tmpdir(), "check-engagement-"));
  const all = {
    "docs/philosophies/ENGAGEMENT_PHILOSOPHY.md": DOCTRINE,
    "apps/demo/ENGAGEMENT.md": APP,
    "packages/ui/src/ok.tsx": "export const x = 1;\n",
    "apps/demo/src/page.tsx": 'export const y = <a data-cta="primary" />;\n',
    ...files,
  };
  for (const [rel, body] of Object.entries(all)) {
    if (body === null) continue;
    mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    writeFileSync(path.join(root, rel), body);
  }
  return root;
}

function run(files) {
  const root = fixture(files);
  try {
    execFileSync("node", [SCRIPT, "--root", root], {
      encoding: "utf8",
      stdio: "pipe",
    });
    return { ok: true, out: "" };
  } catch (e) {
    return { ok: false, out: e.stderr };
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test("a sound tree passes", () => assert.equal(run({}).ok, true));

test("A: JS motion without the reduced-motion setting fails, with it passes", () => {
  const bad = run({
    "packages/ui/src/spin.tsx": "requestAnimationFrame(tick);\n",
  });
  assert.equal(bad.ok, false);
  assert.match(bad.out, /packages\/ui\/src\/spin\.tsx/);
  assert.equal(
    run({ "apps/demo/src/fx.tsx": "import { animate } from 'motion';\n" }).ok,
    false,
  );
  assert.equal(
    run({
      "packages/ui/src/spin.tsx":
        "useReducedMotion(); requestAnimationFrame(tick);\n",
    }).ok,
    true,
  );
});

test("B: an app without ENGAGEMENT.md, or missing a line, fails", () => {
  assert.match(
    run({ "apps/demo/ENGAGEMENT.md": null }).out,
    /apps\/demo\/ENGAGEMENT\.md/,
  );
  assert.match(
    run({ "apps/demo/ENGAGEMENT.md": "Activation event: x\n" }).out,
    /Primary CTA/,
  );
});

test("G: an app that marks no primary CTA, or a file that marks two, fails", () => {
  assert.match(
    run({ "apps/demo/src/page.tsx": "export const y = 1;\n" }).out,
    /apps\/demo \[G\]/,
  );
  assert.match(
    run({
      "apps/demo/src/page.tsx":
        'export const y = [<a data-cta="primary" />, <b data-cta="primary" />];\n',
    }).out,
    /page\.tsx \[G\].*2 primary/,
  );
});

test("C: an unsourced rule or a gap in IDs fails", () => {
  assert.match(
    run({
      "docs/philosophies/ENGAGEMENT_PHILOSOPHY.md":
        "| ENG-1 | rule | Someone | verified | auto |\n",
    }).out,
    /no source year/,
  );
  assert.match(
    run({
      "docs/philosophies/ENGAGEMENT_PHILOSOPHY.md":
        "| ENG-2 | rule | Nielsen 1994 | verified | auto |\n",
    }).out,
    /expected ENG-1/,
  );
});

test("H: an auto rule no check names fails; a named one or a planned one with an intent passes", () => {
  const doc = (check) => ({
    "docs/philosophies/ENGAGEMENT_PHILOSOPHY.md": `| ENG-1 | rule | Nielsen 1994 | verified | ${check} |\n`,
  });
  assert.match(run(doc("auto")).out, /says auto but no check names ENG-1/);
  assert.equal(
    run({ ...doc("auto + review"), "packages/ui/src/x.test.ts": "// ENG-1\n" })
      .ok,
    true,
  );
  // ENG-10 is not ENG-1.
  assert.match(
    run({ ...doc("auto"), "packages/ui/src/x.test.ts": "// ENG-10\n" }).out,
    /no check names ENG-1/,
  );
  // Prose (an .mdx page) that embeds the catalogue is not a check.
  assert.equal(
    run({ ...doc("auto"), "apps/demo/src/rules.mdx": "ENG-1\n" }).ok,
    false,
  );
  assert.match(
    run(doc("planned (nope)")).out,
    /no docs\/intents\/nope\/intent.md/,
  );
  assert.equal(
    run({ ...doc("planned (x)"), "docs/intents/x/intent.md": "# x\n" }).ok,
    true,
  );
  assert.match(run(doc("soon")).out, /not auto, review or planned/);
});

test("D: an infinite CSS animation fails; a finite one passes", () => {
  const bad = run({
    "packages/ui/styles/m.css": "  --animate-x: x 1.6s ease-in-out infinite;\n",
  });
  assert.equal(bad.ok, false);
  assert.match(bad.out, /packages\/ui\/styles\/m\.css:1/);
  assert.equal(
    run({ "apps/demo/app/g.css": ".a { animation: x 1s infinite; }\n" }).ok,
    false,
  );
  assert.equal(
    run({
      "packages/ui/styles/m.css":
        "  --animate-x: x 1.6s ease-in-out 2.5 forwards;\n",
    }).ok,
    true,
  );
});

test("E: a layout transition fails; a transform transition passes", () => {
  const bad = run({
    "packages/ui/src/bar.tsx":
      "const c = 'transition-[height] duration-(--duration-fast)';\n",
  });
  assert.equal(bad.ok, false);
  assert.match(bad.out, /packages\/ui\/src\/bar\.tsx \[E\]: line 1/);
  assert.equal(
    run({ "apps/demo/src/a.tsx": "const s = { transition: 'width 200ms' };\n" })
      .ok,
    false,
  );
  assert.equal(
    run({
      "packages/ui/src/bar.tsx":
        "const c = 'transition-transform transition-[translate,opacity]';\n",
    }).ok,
    true,
  );
});

test("I: an exit on the enter curve, or slower than its enter, fails", () => {
  const sameCurve = run({
    "packages/ui/src/pop.tsx":
      "const c = 'duration-(--duration-base) ease-enter data-ending-style:opacity-0';\n",
  });
  assert.equal(sameCurve.ok, false);
  assert.match(sameCurve.out, /packages\/ui\/src\/pop\.tsx \[I\]/);
  const slowExit = run({
    "packages/ui/src/pop.tsx":
      "const c = 'duration-(--duration-fast) ease-enter data-[closed]:ease-exit " +
      "data-[closed]:duration-(--duration-slow)';\n",
  });
  assert.match(slowExit.out, /\[I2\]/);
  assert.equal(
    run({
      "packages/ui/src/pop.tsx":
        "const c = 'duration-(--duration-base) ease-enter data-ending-style:ease-exit " +
        "data-ending-style:duration-(--duration-fast) data-ending-style:opacity-0';\n",
    }).ok,
    true,
  );
});

test("F: a raw duration fails; a token duration passes", () => {
  const waapi = run({
    "packages/ui/src/pop.tsx":
      "const t = { duration: 200, easing: 'ease-out' };\n",
  });
  assert.equal(waapi.ok, false);
  assert.match(waapi.out, /packages\/ui\/src\/pop\.tsx \[F\]: line 1/);
  for (const cls of ["duration-150", "duration-[200ms]", "{animation:vt-in 300ms ease}", "[transition-duration:200ms]"])
    assert.equal(
      run({
        "packages/ui/src/pop.tsx": `const c = 'transition-opacity ${cls}';\n`,
      }).ok,
      false,
      cls,
    );
  assert.equal(
    run({
      "packages/ui/src/pop.tsx":
        "const t = { duration: motionDuration(el, 'medium') };\n" +
        "const c = 'duration-(--duration-fast) data-[swiping]:duration-0';\n" +
        "const css = 'animation-duration: 0.001ms';\n" +
        "const vt = '{animation:vt-in var(--duration-medium,250ms) ease}';\n",
    }).ok,
    true,
  );
});

test("J: slow hover or press feedback fails; base feedback or a slow non-pointer transition passes", () => {
  for (const v of [
    "hover:border-primary",
    "motion-safe:group-hover:scale-105",
    "active:scale-95",
  ]) {
    const r = run({
      "packages/ui/src/card.tsx": `const c = 'transition-transform duration-(--duration-slow) ${v}';\n`,
    });
    assert.equal(r.ok, false, v);
    assert.match(r.out, /card\.tsx \[J\]: line 1/);
  }
  assert.equal(
    run({
      "packages/ui/src/card.tsx":
        "const c = 'transition-colors duration-(--duration-base) hover:bg-muted';\n" +
        "\n\n\nconst d = 'transition-opacity duration-(--duration-medium) data-[active]:opacity-100';\n",
    }).ok,
    true,
  );
});

test("N: a button with no press state fails; an inline, constant or variant press style passes", () => {
  const bad = run({
    "packages/ui/src/close.tsx":
      'export const C = () => <button type="button" className="rounded-md">x</button>;\n',
  });
  assert.equal(bad.ok, false);
  assert.match(bad.out, /close\.tsx \[N\]: <button> on line\(s\) 1 has no press state/);
  for (const body of [
    'export const C = () => <button className="transition-transform motion-safe:active:scale-[0.97]" />;\n',
    "const BASE = 'rounded transition-transform active:scale-95';\nconst cls = cn(BASE, x);\nexport const C = () => <button className={cls} />;\n",
    "export const C = () => <button className={buttonVariants({ size: 'sm' })} />;\n",
    'export const C = ({ render = <button type="button" /> }) => render;\n',
  ])
    assert.equal(run({ "packages/ui/src/close.tsx": body }).ok, true, body);
  assert.equal(
    run({ "packages/ui/src/charts/xy-chart.tsx": 'export const C = () => <button className="x" />;\n' }).ok,
    true,
  );
});

test("Z: a press scale with no scale transition fails; one that transitions scale passes", () => {
  for (const cls of ["active:scale-95", "transition-colors active:scale-95", "transition-[background-color,transform] active:scale-95"]) {
    const r = run({ "packages/ui/src/press.tsx": `export const C = () => <a className="${cls}" />;\n` });
    assert.equal(r.ok, false, cls);
    assert.match(r.out, /press\.tsx \[Z\]: press scale on line\(s\) 1 snaps/);
  }
  for (const cls of ["transition active:scale-95", "transition-transform active:scale-95", "transition-[color,scale] active:scale-95"])
    assert.equal(run({ "packages/ui/src/press.tsx": `export const C = () => <a className="${cls}" />;\n` }).ok, true, cls);
  const viaConst = "const BASE = 'transition-[scale] active:scale-95';\nexport const C = () => <a className={cn(BASE)} />;\n";
  assert.equal(run({ "packages/ui/src/press.tsx": viaConst }).ok, true);
});

test("AA: a hover color with no color transition fails; one that transitions color passes", () => {
  for (const cls of ["hover:bg-muted", "transition-transform hover:text-primary", "transition-[scale] hover:border-ring"]) {
    const r = run({ "packages/ui/src/hover.tsx": `export const C = () => <a className="${cls}" />;\n` });
    assert.equal(r.ok, false, cls);
    assert.match(r.out, /hover\.tsx \[AA\]: hover color on line\(s\) 1 snaps/);
  }
  for (const cls of ["motion-safe:transition-colors hover:bg-muted", "transition hover:text-primary", "transition-[color,scale] hover:text-primary", "group-hover:bg-muted"])
    assert.equal(run({ "packages/ui/src/hover.tsx": `export const C = () => <a className="${cls}" />;\n` }).ok, true, cls);
});

test("AC: a data component without Empty or Error stories fails; all three states pass", () => {
  const comp = (error) =>
    `type P = {\n  loading?: boolean;\n${error ? "  error?: unknown;\n" : ""}};\nexport const Spark = () => <span data-slot="spark-empty" />;\n`;
  const story = (names) => names.map((n) => `export const ${n} = {};`).join("\n") + "\n";
  const file = "packages/ui/src/charts/spark.tsx";
  const stories = "apps/storybook/src/stories/charts/Spark.stories.tsx";
  const app = {
    "apps/storybook/ENGAGEMENT.md": APP,
    "apps/storybook/src/page.tsx": 'export const y = <a data-cta="primary" />;\n',
  };
  const bad = run({ ...app, [file]: comp(true), [stories]: story(["Default", "Loading"]) });
  assert.equal(bad.ok, false);
  assert.match(bad.out, /spark\.tsx \[AC\]: .*no Empty, Error story/);
  assert.match(run({ [file]: comp(false) }).out, /spark\.tsx \[AC\]: .*has no story file/);
  for (const files of [
    { ...app, [file]: comp(true), [stories]: story(["Default", "Loading", "Empty", "FetchFailed"]) },
    { ...app, [file]: comp(false), [stories]: story(["Loading", "EmptyDark"]) },
  ])
    { const r = run(files); assert.equal(r.ok, true, r.out); }
});

test("AD: a component with a click handler and no play() story fails; a comment does not count", () => {
  const file = "packages/ui/src/patterns/chip.tsx";
  const stories = "apps/storybook/src/stories/blocks/Chip.stories.tsx";
  const comp = 'export const Chip = ({ on }) => <button onClick={on}>x</button>;\n';
  const bad = run({ [file]: comp, [stories]: "export const Default = {};\n" });
  assert.equal(bad.ok, false);
  assert.match(bad.out, /chip\.tsx \[AD\]: has event handlers but .*no play\(\) story/);
  const played = "export const Default = { play: async () => {} };\n";
  assert.doesNotMatch(run({ [file]: comp, [stories]: played }).out, /\[AD\]/);
  const doc = "/** Wire `<button onClick={retry}>` yourself. */\nexport const Chip = () => <span />;\n";
  assert.doesNotMatch(run({ [file]: doc, [stories]: "export const Default = {};\n" }).out, /\[AD\]/);
});

test("O: an error panel with no Retry fails; one wired to onRetry or an inline glyph passes", () => {
  const panel = (extra) =>
    `export const C = ({ onRetry }) => <div data-state="error"><p role="alert">x</p>${extra}</div>;\n`;
  const bad = run({ "packages/ui/src/chart.tsx": panel("") });
  assert.equal(bad.ok, false);
  assert.match(bad.out, /chart\.tsx \[O\]: error panel has no Retry/);
  for (const body of [
    panel('<button className="transition-transform active:scale-95" onClick={onRetry}>Retry</button>'),
    'export const C = () => <span data-state="error"><Badge /></span>;\n',
  ])
    assert.equal(run({ "packages/ui/src/chart.tsx": body }).ok, true, body);
});

test("P: a raw easing fails; a token, linear or a comment passes", () => {
  for (const line of [
    "const E = 'cubic-bezier(0.2, 0, 0, 1)';",
    "el.animate(k, { easing: 'ease-out' });",
    'const c = "transition-opacity ease-in-out";',
  ]) {
    const r = run({ "packages/ui/src/fx.tsx": line + "\n" });
    assert.equal(r.ok, false, line);
    assert.match(r.out, /fx\.tsx \[P\]: line 1 types a raw easing/);
  }
  for (const line of [
    "el.animate(k, { easing: motionEase(el, 'enter') });",
    "el.animate(k, { easing: 'linear' });",
    'const c = "transition-opacity ease-enter";',
    "const v = 'var(--ease-exit,ease-in)';",
    " * - Hover: strands draw over 500ms (ease-out).",
  ])
    assert.equal(run({ "packages/ui/src/fx.tsx": line + "\n" }).ok, true, line);
  assert.equal(
    run({ "packages/ui/src/lib/motion-token.ts": "const E = 'cubic-bezier(0.16, 1, 0.3, 1)';\n" }).ok,
    true,
  );
});

test("S: aria-sort without a stated order fails; with a sort-state slot it passes", () => {
  const head = '<th aria-sort={ariaSortOf(sort, id)}>x</th>\n';
  const r = run({ "packages/ui/src/patterns/grid.tsx": head });
  assert.equal(r.ok, false);
  assert.match(r.out, /grid\.tsx \[S\]: sets aria-sort but never states the order/);
  assert.equal(run({ "packages/ui/src/patterns/grid.tsx": head + '<span data-slot="grid-sort-state" />\n' }).ok, true);
});

test("T: a fixed-string emptyMessage default fails; a query-echo default passes", () => {
  const r = run({ "packages/ui/src/primitives/pick.tsx": "function P({ emptyMessage = 'No results found.' }) {}\n" });
  assert.equal(r.ok, false);
  assert.match(r.out, /pick\.tsx \[T\]: defaults emptyMessage to a fixed string/);
  const ok = " * emptyMessage=\"No plugin matches.\"\nfunction P({ emptyMessage = echo }) {}\n";
  assert.equal(run({ "packages/ui/src/primitives/pick.tsx": ok }).ok, true);
});

test("U: an emptyMessage prop without a loading prop fails; with one it passes", () => {
  const props = "interface P {\n  emptyMessage?: string;\n";
  const r = run({ "packages/ui/src/primitives/pick.tsx": props + "}\n" });
  assert.equal(r.ok, false);
  assert.match(r.out, /pick\.tsx \[U\]: has an emptyMessage but no loading prop/);
  assert.equal(run({ "packages/ui/src/primitives/pick.tsx": props + "  loading?: boolean;\n}\n" }).ok, true);
});

test("V: a destructive button without an ENG-29 test fails; one with it passes", () => {
  const ui = { "packages/ui/src/patterns/wipe.tsx": '<Button variant="destructive" onClick={onWipe}>Wipe</Button>\n' };
  const r = run(ui);
  assert.equal(r.ok, false);
  assert.match(r.out, /wipe\.tsx \[V\]: renders a destructive button that no ENG-29 test covers/);
  const covered = { ...ui, "packages/ui/__tests__/wipe.test.tsx": "// ENG-29: confirm first\nimport { Wipe } from '../src/patterns/wipe.js';\n" };
  assert.equal(run(covered).ok, true);
  // A destructive button in a doc comment is an example, not a control.
  assert.equal(run({ "packages/ui/src/patterns/wipe.tsx": ' *   trigger={<Button variant="destructive">Delete</Button>}\n' }).ok, true);
});

test("W: a copy confirmation other than plain 'Copied' fails; 'Copied' and comments pass", () => {
  for (const said of ["'Copied!'", '"Copied."', "'Copied to clipboard'"]) {
    const r = run({ "packages/ui/src/primitives/snip.tsx": `const label = copied ? ${said} : 'Copy';\n` });
    assert.equal(r.ok, false, said);
    assert.match(r.out, /snip\.tsx \[W\]: says .* after a copy; say "Copied"/);
  }
  assert.equal(run({ "packages/ui/src/primitives/snip.tsx": "// flips \"Copied!\"\nconst label = copied ? 'Copied' : 'Copy';\n" }).ok, true);
});

test("Y: a pressed toggle painted only by aria-pressed:bg fails; adding a non-color cue passes", () => {
  const f = "packages/ui/src/charts/legend.tsx";
  const r = run({ [f]: "className='hover:bg-muted aria-pressed:bg-muted'\n" });
  assert.equal(r.ok, false);
  assert.match(r.out, /legend\.tsx:1 \[Y\]: pressed state shown by background color only/);
  assert.equal(run({ [f]: "className='aria-pressed:bg-muted aria-pressed:underline'\n" }).ok, true);
  assert.equal(run({ [f]: "className='hover:bg-muted'\n" }).ok, true);
});

test("X: a frame loop rewriting textContent needs an sr-only final text and an aria-hidden layer", () => {
  const anim = "nextFrame(step);\nel.textContent = out;\n";
  const r = run({ "packages/ui/src/effects/scramble.tsx": anim + "return <span>{children}</span>;\n" });
  assert.equal(r.ok, false);
  assert.match(r.out, /scramble\.tsx \[X\]: animates textContent/);
  const ok = anim + '<span className="sr-only">{children}</span><span aria-hidden ref={ref} />\n';
  assert.equal(run({ "packages/ui/src/effects/scramble.tsx": ok }).ok, true);
  assert.equal(run({ "packages/ui/src/primitives/label.tsx": "el.textContent = 'x';\n" }).ok, true);
});

test("R: delight or playful copy on an error surface fails; plain error and delight elsewhere pass", () => {
  for (const [file, line] of [
    ["packages/ui/src/patterns/error-fallback.tsx", "import { Celebrate } from '../effects/celebrate.js';"],
    ["packages/ui/src/primitives/alert.tsx", "const title = 'Oops, something broke';"],
    ["packages/ui/src/templates/not-found-template.tsx", "const t = 'Lost? \u{1F389}';"],
  ]) {
    const r = run({ [file]: line + "\n" });
    assert.equal(r.ok, false, file);
    assert.match(r.out, /\[R\]: line 1 puts delight/);
  }
  assert.equal(run({ "packages/ui/src/primitives/alert.tsx": "const title = 'The request failed. Retry.';\n" }).ok, true);
  assert.equal(run({ "packages/ui/src/games/duel.tsx": "import { Celebrate } from '../effects/celebrate.js';\n" }).ok, true);
  assert.equal(run({ "packages/ui/src/effects/reveal.tsx": "// nothing loops\n" }).ok, true);
});

test("Q: a token stretched past the band fails; ambient and the band pass", () => {
  const r = run({ "packages/ui/src/fx.tsx": "el.animate(k, { duration: motionDuration(el, 'slow') * 1.5 });\n" });
  assert.equal(r.ok, false);
  assert.match(r.out, /fx\.tsx \[Q\]: line 1 stretches a motion token/);
  const css = run({ "packages/ui/styles/structure/motion.css": "  --duration-slow: 600ms;\n" });
  assert.equal(css.ok, false);
  assert.match(css.out, /--duration-slow is 600ms/);
  for (const line of [
    "el.animate(k, { duration: motionDuration(el, 'ambient') * 2 });",
    "el.animate(k, { duration: motionDuration(el, 'slow') * 0.5 });",
    "el.animate(k, { duration: motionDuration(el, 'slow') });",
  ])
    assert.equal(run({ "packages/ui/src/fx.tsx": line + "\n" }).ok, true, line);
  assert.equal(run({ "packages/ui/styles/structure/motion.css": "  --duration-fast: 100ms;\n  --duration-ambient: 6000ms;\n" }).ok, true);
});

test("Q: a trail without a reduced-motion read fails; with it, it passes", () => {
  const line = "el.animate(k, { duration: motionDuration(el, 'trail') });\n";
  const r = run({ "packages/ui/src/fx.tsx": line });
  assert.equal(r.ok, false);
  assert.match(r.out, /fx\.tsx \[Q\] trail: plays a trail without reading useReducedMotion/);
  assert.equal(run({ "packages/ui/src/fx.tsx": "const reduced = useReducedMotion();\n" + line }).ok, true);
});

test("K: a popup animating on data-open fails without the keyboard clamp in preflight", () => {
  const menu = {
    "packages/ui/src/menu.tsx": "const c = 'data-[open]:animate-in data-[closed]:animate-out';\n",
  };
  const r = run(menu);
  assert.equal(r.ok, false);
  assert.match(r.out, /preflight\.css \[K\]: packages\/ui\/src\/menu\.tsx/);
  assert.equal(
    run({
      ...menu,
      "packages/ui/styles/page/preflight.css":
        ":root:has(:focus-visible) :is([data-open], [data-closed]) {\n  animation: none !important;\n}\n",
    }).ok,
    true,
  );
});

test("allowlist: a listed gap passes; a stale entry fails", () => {
  const allow = (o) => ({
    "scripts/check-engagement.allow.json": JSON.stringify(o),
  });
  assert.equal(
    run({
      "apps/demo/ENGAGEMENT.md": null,
      ...allow({ "apps/demo/ENGAGEMENT.md": "G1" }),
    }).ok,
    true,
  );
  assert.match(
    run(allow({ "apps/demo/ENGAGEMENT.md": "G1" })).out,
    /passes now; remove the entry/,
  );
});

test("L: a test-runner without a reduced-motion pass in CI fails", () => {
  const sb = {
    "apps/storybook/ENGAGEMENT.md": APP,
    "apps/storybook/src/page.tsx": 'export const y = <a data-cta="primary" />;\n',
  };
  const runner = { ...sb, "apps/storybook/.storybook/test-runner.ts": "export default {};\n" };
  const r = run(runner);
  assert.equal(r.ok, false);
  assert.match(r.out, /test-runner\.ts \[L\]/);
  assert.match(r.out, /ci\.yml \[L\]/);
  assert.equal(
    run({
      ...sb,
      "apps/storybook/.storybook/test-runner.ts": "page.emulateMedia({ reducedMotion: 'reduce' });\n",
      ".github/workflows/ci.yml": "env:\n  SB_REDUCED_MOTION: '1'\nrun: npx test-storybook --includeTags play-fn\n",
    }).ok,
    true,
  );
});

test("M: a popup primitive without an ENG-91 play fails once Storybook has primitive stories", () => {
  const popup = {
    "apps/storybook/ENGAGEMENT.md": APP,
    "apps/storybook/src/page.tsx": 'export const y = <a data-cta="primary" />;\n',
    "packages/ui/src/primitives/drop-menu.tsx": "const c = 'data-open:animate-in';\n",
    "packages/ui/styles/page/preflight.css":
      ":root:has(:focus-visible) :is([data-open], [data-closed]) {\n  animation: none !important;\n}\n",
  };
  assert.equal(run(popup).ok, true, "no stories folder: nothing to check");
  const story = "apps/storybook/src/stories/primitives/DropMenu.stories.tsx";
  const r = run({ ...popup, [story]: "export const Flow = {};\n" });
  assert.equal(r.ok, false);
  assert.match(r.out, /DropMenu\.stories\.tsx \[M\]: packages\/ui\/src\/primitives\/drop-menu\.tsx/);
  assert.equal(run({ ...popup, [story]: "step('ends closed (ENG-91)')\n" }).ok, true);
});

test("AE: a motion token without its Pausable and Reduced motion cells fails", () => {
  const css = "packages/ui/styles/structure/motion.css";
  const doc = "docs/philosophies/MOTION_PHILOSOPHY.md";
  const tokens = ":root {\n  --duration-fast: 100ms;\n  --animate-x: x 1s;\n}\n";
  const head = "| Token | Value | Pausable | Reduced motion |\n| - | - | - | - |\n";
  const bad = run({ [css]: tokens, [doc]: head + "| `--duration-fast` | 100ms | Ends | Clamped |\n| `--animate-x` | 1s | | |\n" });
  assert.equal(bad.ok, false);
  assert.match(bad.out, /motion\.css --animate-x \[AE\]/);
  assert.doesNotMatch(bad.out, /--duration-fast \[AE\]/);
  const good = head + "| `--duration-fast` | 100ms | Ends | Clamped |\n| `--animate-x` | 1s | Ends | None |\n";
  assert.doesNotMatch(run({ [css]: tokens, [doc]: good }).out, /\[AE\]/);
});

test("AF: expressive motion in a menu or form control fails; milestones and press feedback pass", () => {
  const menu = "packages/ui/src/primitives/drop-menu.tsx";
  for (const cls of ["motion-safe:animate-bounce", "starting:scale-50", "hover:scale-110", "zoom-in-75"]) {
    const r = run({ [menu]: `const c = '${cls}';\n` });
    assert.equal(r.ok, false, cls);
    assert.match(r.out, /drop-menu\.tsx \[AF\]/);
  }
  const ease = run({ "packages/ui/src/primitives/text-field.tsx": "const e = 'cubic-bezier(0.34, 1.56, 0.64, 1)';\n" });
  assert.match(ease.out, /text-field\.tsx \[AF\]/);
  const calm = "const c = 'zoom-in-95 active:scale-97 scale-100 cubic-bezier(0.16, 1, 0.3, 1)';\n";
  assert.doesNotMatch(run({ [menu]: calm }).out, /\[AF\]/);
  assert.doesNotMatch(run({ "packages/ui/src/games/streak.tsx": "const c = 'starting:scale-50';\n" }).out, /\[AF\]/);
});

test("AG: a repeating animation faster than 3 per second, or a red pulse, fails", () => {
  const css = "packages/ui/styles/structure/blink.css";
  const src = "packages/ui/src/primitives/badge.tsx";
  for (const [f, body] of [
    [css, ".x { animation: blink 200ms steps(2) infinite; }\n"],
    [css, ":root { --animate-blink: blink 0.1s linear 6; }\n"],
    [src, "const c = 'animate-[blink_250ms_infinite]';\n"],
    [src, "const c = 'motion-safe:animate-pulse bg-destructive';\n"],
  ]) {
    const r = run({ [f]: body });
    assert.equal(r.ok, false, body);
    assert.match(r.out, /\[AG\]/, body);
  }
  for (const [f, body] of [
    [css, ".x { animation: strand-loop 1.6s ease-in-out 2.5 forwards; }\n"],
    [css, ".x { animation: pop 150ms ease-out; }\n"],
    [src, "const c = 'animate-pulse bg-muted'; const d = 'text-destructive';\n"],
  ])
    assert.doesNotMatch(run({ [f]: body }).out, /\[AG\]/, body);
});

test("AH: a streak or variable reward fails; a meteor streak passes", () => {
  const src = "packages/ui/src/patterns/return-card.tsx";
  for (const body of [
    "export const C = ({ currentStreak }) => currentStreak;\n",
    "export const C = () => <p>7 day streak, keep it going</p>;\n",
    "export const C = () => <p>Claim your daily bonus</p>;\n",
    "export const C = () => <p>Open for a mystery reward</p>;\n",
  ]) {
    const r = run({ [src]: body });
    assert.equal(r.ok, false, body);
    assert.match(r.out, /\[AH\]/, body);
  }
  assert.doesNotMatch(run({ "packages/ui/src/games/streak.tsx": "export const s = ({ streakDays }) => streakDays;\n" }).out, /\[AH\]/);
  assert.doesNotMatch(run({ [src]: "export const C = ({ streakColor }) => <i style={{ color: streakColor }} />;\n" }).out, /\[AH\]/);
});

test("AI: a product boast in copy fails; the same word in a comment passes", () => {
  const src = "packages/ui/src/patterns/hero.tsx";
  for (const body of [
    "export const H = () => <h1>Blazing fast comparisons</h1>;\n",
    "export const t = 'The world-class way to pick a package';\n",
  ]) {
    const r = run({ [src]: body });
    assert.equal(r.ok, false, body);
    assert.match(r.out, /\[AI\]/, body);
  }
  assert.doesNotMatch(run({ [src]: "// no blazing fast claims here\nexport const H = () => <h1>You picked the lighter one</h1>;\n" }).out, /\[AI\]/);
});

test("AJ: a bare error code in copy fails; the code in logic or a comment passes", () => {
  const src = "packages/ui/src/patterns/fetch-error.tsx";
  for (const body of [
    "export const E = () => <p>Failed: ECONNREFUSED</p>;\n",
    "export const E = () => <Alert title=\"Error 500\" />;\n",
    "export const E = () => <p>ERR_INVALID_PACKAGE_NAME</p>;\n",
  ]) {
    const r = run({ [src]: body });
    assert.equal(r.ok, false, body);
    assert.match(r.out, /\[AJ\]/, body);
  }
  assert.doesNotMatch(
    run({ [src]: "// ENOENT means the registry had no such package\nexport const E = ({ code }) => code === 'ENOENT' ? <p>That package isn't on npm</p> : null;\n" }).out,
    /\[AJ\]/,
  );
});

test("AK: a clickable legend entry must be a toggle button", () => {
  const src = "packages/ui/src/charts/bar-legend.tsx";
  for (const body of [
    "export const L = ({ on }) => <li data-slot=\"bar-legend-item\" onClick={() => on()}>A</li>;\n",
    "export const L = ({ on }) => <button type=\"button\" data-slot=\"bar-legend-item\" onClick={() => on()}>A</button>;\n",
  ]) {
    const r = run({ [src]: body });
    assert.equal(r.ok, false, body);
    assert.match(r.out, /\[AK\]/, body);
  }
  assert.doesNotMatch(
    run({ [src]: "export const L = ({ p, on }) => <button\n  type=\"button\"\n  aria-pressed={p}\n  data-slot=\"bar-legend-item\"\n  onClick={() => on((c) => !c)}\n>A</button>;\n" }).out,
    /\[AK\]/,
  );
  assert.doesNotMatch(run({ [src]: "export const L = () => <ul data-slot=\"bar-legend\"><li>A</li></ul>;\n" }).out, /\[AK\]/);
});

test("AL: a tooltip a reader cannot hover onto fails", () => {
  const src = "packages/ui/src/primitives/hint.tsx";
  for (const body of [
    "export const H = () => <Tooltip.Root disableHoverablePopup><p /></Tooltip.Root>;\n",
    "export const H = () => <Tooltip.Popup\n  role=\"tooltip\"\n  className=\"pointer-events-none bg-primary\"\n>Hi</Tooltip.Popup>;\n",
  ]) {
    const r = run({ [src]: body });
    assert.equal(r.ok, false, body);
    assert.match(r.out, /\[AL\]/, body);
  }
  assert.doesNotMatch(
    run({ [src]: "export const H = () => <div data-slot=\"chart-tooltip\" aria-hidden className=\"pointer-events-none\" />;\n" }).out,
    /\[AL\]/,
  );
});
