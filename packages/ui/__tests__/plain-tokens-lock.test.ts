import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * page/plain.css copies the structure/ tokens it reads, because on a page
 * with no Tailwind their `@theme` blocks declare nothing. A copy that drifts
 * would restyle plain pages differently from every Tailwind app.
 */
const STYLES = join(__dirname, "..", "styles");
const read = (f: string) =>
  readFileSync(join(STYLES, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

// First declaration of a name wins: layout.css later re-declares spacing for [data-density='comfortable'].
const decls = (css: string) => {
  const out = new Map<string, string>();
  for (const m of css.matchAll(/^\s*(--[\w-]+):\s*([^;]+);/gm))
    if (!out.has(m[1])) out.set(m[1], m[2].trim());
  return out;
};

describe("page/plain.css token copies", () => {
  const plain = read("page/plain.css");
  const from = plain.indexOf("--text-h1:");
  const copied = decls(plain.slice(from, plain.indexOf("margin: 0;")));
  const source = new Map<string, string>();
  for (const f of [
    "structure/type.css",
    "structure/layout.css",
    "structure/radius.css",
    "structure/motion.css",
  ]) {
    for (const [k, v] of decls(read(f))) if (!source.has(k)) source.set(k, v);
  }

  it("copies something", () => {
    expect(copied.size).toBeGreaterThan(15);
  });

  it.each([...copied])("%s equals structure/", (name, value) => {
    expect(source.get(name)).toBe(value);
  });

  it("declares every token its own rules read from structure/", () => {
    const used = new Set(
      [
        ...plain.matchAll(
          /var\((--(?:text|tracking|spacing|radius|ease)[\w-]*)/g,
        ),
      ].map((m) => m[1]),
    );
    for (const name of used)
      expect(copied.has(name) || name === "--radius", name).toBe(true);
  });
});

describe("page/plain.css font stacks", () => {
  const norm = (v: string | undefined) =>
    v?.replace(/\s+/g, " ").replace(/"/g, "'");
  const plain = decls(read("page/plain.css"));
  const fonts = decls(read("page/fonts.css"));
  it.each(["--font-sans", "--font-mono"])("%s equals fonts.css", (name) => {
    expect(norm(plain.get(name))).toBeTruthy();
    expect(norm(plain.get(name))).toBe(norm(fonts.get(name)));
  });
});
