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
  // One `scrollBy` a page left or right; a layer helper for one caller is YAGNI.
  "patterns/carousel.tsx": ["scroll"],
  // iOS detection: `navigator.maxTouchPoints` and `navigator.standalone` are reads, not subscriptions.
  "patterns/install-prompt.tsx": ["navigator"],
  // One observer over every step, keyed by `entry.target`; `observeIntersection` watches one element.
  "patterns/scroll-story.tsx": ["IntersectionObserver"],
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
