/**
 * Browser API Lock
 *
 * Components reach the browser through `src/lib/` (frame, observe, events,
 * timers, media-query, scroll, storage, clipboard, page): one place that is
 * SSR-safe, cleans up after itself and respects reduced motion. A component
 * that calls `new IntersectionObserver` or `localStorage` directly re-solves
 * those three problems, usually one of them wrong, in a copy the consumer owns.
 *
 * Outside `src/lib/`, no source file (tests and stories excepted) may name a
 * raw browser API from `APIS`. `el.focus()` on a ref is allowed: it is the
 * element's own method, not a global, and React has no other way to move focus.
 *
 * `KNOWN` lists files that still call one, per API. It may only shrink: a new
 * call fails, and so does a listed one that is gone (remove its entry).
 */

import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "fs";
import { join, relative, resolve, sep } from "path";

const SRC = resolve(__dirname, "../src");

/** API name → the pattern that finds a raw call in comment-stripped source. */
export const APIS: Record<string, RegExp> = {
  IntersectionObserver: /\bnew IntersectionObserver\b/,
  ResizeObserver: /\bnew ResizeObserver\b/,
  MutationObserver: /\bnew MutationObserver\b/,
  addEventListener: /\.(?:add|remove)EventListener\(/,
  timers: /\b(?:setTimeout|setInterval|clearTimeout|clearInterval)\(/,
  matchMedia: /\bmatchMedia\(/,
  storage: /\b(?:localStorage|sessionStorage)\b/,
  frame: /\b(?:requestAnimationFrame|cancelAnimationFrame|requestIdleCallback|cancelIdleCallback)\(/,
  navigator: /\bnavigator\??\./,
  "document.fonts": /\bdocument\.fonts\b/,
  visibilitychange: /['"]visibilitychange['"]/,
  scroll: /\.(?:scrollIntoView|scrollTo|scrollBy)\??\.?\(/,
};

/** File (relative to packages/ui/src) → raw APIs it still calls. */
const KNOWN: Record<string, string[]> = {
  "charts/dot-plot.tsx": ["IntersectionObserver", "ResizeObserver"],
  "charts/seat-chart.tsx": ["IntersectionObserver"],
  "charts/share-chart.tsx": ["IntersectionObserver"],
  "charts/time-slider.tsx": ["timers"],
  "effects/celebrate.tsx": ["navigator"],
  "effects/count-up.tsx": ["IntersectionObserver", "frame"],
  "effects/decode-text.tsx": ["IntersectionObserver", "frame"],
  "effects/draw-on.tsx": ["IntersectionObserver", "addEventListener"],
  "effects/edge-glow.tsx": ["IntersectionObserver"],
  "effects/gradient-mesh.tsx": ["IntersectionObserver"],
  "effects/grid-field.tsx": ["IntersectionObserver", "addEventListener"],
  "effects/marker.tsx": ["IntersectionObserver"],
  "effects/pointer-surface.tsx": ["matchMedia"],
  "effects/reveal.tsx": ["IntersectionObserver", "addEventListener"],
  "effects/rotating-text.tsx": ["timers"],
  "effects/scroller.tsx": ["IntersectionObserver", "ResizeObserver"],
  "effects/sheen-text.tsx": ["IntersectionObserver"],
  "effects/sheen.tsx": ["IntersectionObserver"],
  "effects/sky-backdrop.tsx": ["IntersectionObserver"],
  "effects/split-text.tsx": ["IntersectionObserver"],
  "effects/stagger-list.tsx": ["IntersectionObserver", "addEventListener"],
  "effects/starfield.tsx": ["IntersectionObserver", "ResizeObserver", "addEventListener", "frame", "visibilitychange"],
  "effects/thread-lines.tsx": ["IntersectionObserver"],
  "effects/view-transition.tsx": ["matchMedia"],
  "games/agenda.tsx": ["addEventListener", "timers"],
  "games/daily-puzzle.tsx": ["timers"],
  "games/duel.tsx": ["navigator", "timers"],
  "games/join-code.tsx": ["navigator", "timers"],
  "games/live-room.tsx": ["addEventListener", "timers", "visibilitychange"],
  "games/podium.tsx": ["timers"],
  "games/reminder-offer.tsx": ["timers"],
  "games/room-model.ts": ["addEventListener"],
  "games/share-card.tsx": ["navigator", "timers"],
  "games/standings.tsx": ["timers"],
  "games/timer-ring.tsx": ["timers"],
  "mdx/mermaid.tsx": ["addEventListener", "matchMedia"],
  "patterns/app-header-edge.tsx": ["addEventListener"],
  "patterns/carousel.tsx": ["ResizeObserver", "scroll"],
  "patterns/commitment.tsx": ["timers"],
  "patterns/dialogue-stepper.tsx": ["scroll"],
  "patterns/flip-card.tsx": ["timers"],
  "patterns/install-prompt.tsx": ["addEventListener", "navigator", "storage"],
  "patterns/lint-playground.tsx": ["timers"],
  "patterns/multi-step-form.tsx": ["addEventListener", "scroll"],
  "patterns/photo-upload-xhr.ts": ["addEventListener"],
  "patterns/photo-upload.tsx": ["addEventListener", "navigator", "timers"],
  "patterns/pull-to-refresh.tsx": ["addEventListener", "timers"],
  "patterns/scroll-story.tsx": ["IntersectionObserver"],
  "patterns/share-buttons.tsx": ["navigator", "timers"],
  "patterns/thread-steps.tsx": ["IntersectionObserver"],
  "patterns/timeline-map.tsx": ["ResizeObserver"],
  "patterns/topbar-scroll-edge.tsx": ["addEventListener"],
  "primitives/code-block.tsx": ["navigator", "timers"],
  "primitives/command-palette.tsx": ["addEventListener"],
  "primitives/prose.tsx": ["ResizeObserver"],
  "primitives/reading-strand.tsx": ["addEventListener", "frame"],
  "primitives/toc.tsx": ["ResizeObserver", "addEventListener", "frame", "scroll", "timers"],
};

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.tsx?$/.test(name) && !/\.(test|stories)\.tsx?$/.test(name))
      out.push(full);
  }
  return out;
}

/** Source with block and line comments removed (a `://` in a URL survives). */
export function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:\\])\/\/.*$/gm, "$1");
}

/** The APIs from `APIS` that `source` calls directly. */
export function rawApis(source: string): string[] {
  const code = stripComments(source);
  return Object.keys(APIS).filter((api) => APIS[api]!.test(code));
}

function found(): Record<string, string[]> {
  const hits: Record<string, string[]> = {};
  for (const file of walk(SRC)) {
    const rel = relative(SRC, file);
    if (rel.startsWith(`lib${sep}`)) continue;
    const apis = rawApis(readFileSync(file, "utf8"));
    if (apis.length) hits[rel.split(sep).join("/")] = apis.sort();
  }
  return hits;
}

describe("browser api lock", () => {
  it("finds raw calls and ignores comments and the layer's own names", () => {
    expect(rawApis("const io = new IntersectionObserver(cb);")).toEqual(["IntersectionObserver"]);
    expect(rawApis("window.addEventListener('scroll', f);")).toEqual(["addEventListener"]);
    expect(rawApis("const t = setTimeout(f, 10);")).toEqual(["timers"]);
    expect(rawApis("localStorage.getItem('k')")).toEqual(["storage"]);
    expect(rawApis("await navigator.clipboard.writeText(t)")).toEqual(["navigator"]);
    expect(rawApis("el.scrollIntoView?.({ block: 'nearest' })")).toEqual(["scroll"]);
    expect(rawApis("// calls navigator.clipboard\n/* new ResizeObserver */")).toEqual([]);
    expect(rawApis("import { scrollIntoView } from '../lib/scroll.js'; scrollIntoView(el);")).toEqual([]);
    expect(rawApis("const u = 'https://x.dev'; ref.current?.focus();")).toEqual([]);
  });

  it("no raw browser API outside src/lib, except the shrinking KNOWN list", () => {
    const sorted = Object.fromEntries(
      Object.entries(KNOWN).map(([f, a]) => [f, [...a].sort()]),
    );
    expect(found()).toEqual(sorted);
  });
});
