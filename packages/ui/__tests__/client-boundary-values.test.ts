import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

// A server component that imports a plain value (a class string, a constant) from a
// "use client" module gets a client reference, not the value: the string is undefined
// on the server and every class built from it is lost. Components are fine to import;
// lowercase/SCREAMING values are not. (Topbar nav lost its spacing this way.)
const SRC = resolve(__dirname, "../src");
const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [join(dir, e.name)] : [],
  );
const isClient = (src: string) => /^\s*["']use client["']/.test(src);
const read = (p: string) => readFileSync(p, "utf8");
const resolveTs = (from: string, spec: string) => {
  const base = resolve(dirname(from), spec.replace(/\.js$/, ""));
  for (const ext of [".tsx", ".ts"]) {
    try { return { path: base + ext, src: read(base + ext) }; } catch { /* next */ }
  }
  return undefined;
};

// ponytail: known crossings, same bug, fixed in their own change; this list only shrinks.
const KNOWN = new Set([
  "charts/radial-weave.tsx imports MIN_VIEWPORT from client ./time-series.js",
  "charts/radial-weave.tsx imports SERIES_STYLE from client ./time-series.js",
  "charts/radial-weave.tsx imports TIME_SERIES_LABELS from client ./time-series.js",
  "lib/scroll.ts imports matchesMedia from client ./media-query.js",
  "primitives/pagination.tsx imports buttonVariants from client ./button.js",
]);

describe("server modules import only components from client modules", () => {
  it("has no plain value crossing the client boundary", () => {
    const bad: string[] = [];
    for (const file of files(SRC)) {
      const src = read(file);
      if (isClient(src)) continue;
      for (const m of src.matchAll(/import\s+(?!type\b)\{([^}]*)\}\s+from\s+["'](\.[^"']+)["']/g)) {
        const target = resolveTs(file, m[2]!);
        if (!target || !isClient(target.src)) continue;
        const values = m[1]!.split(",").map((s) => s.trim()).filter((s) => s && !s.startsWith("type ") && !/^[A-Z][a-z]/.test(s));
        for (const v of values) bad.push(`${file.slice(SRC.length + 1)} imports ${v} from client ${m[2]}`);
      }
    }
    expect(bad.filter((b) => !KNOWN.has(b))).toEqual([]);
  });
});
