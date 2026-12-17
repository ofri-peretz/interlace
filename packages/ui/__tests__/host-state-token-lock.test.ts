/**
 * Host state-token lock
 *
 * The documented way to brand Interlace is the shadcn cssVars: a host sets `--primary` (and the
 * rest of shadcn's set) on `:root`, unlayered, and every component follows. A semantic token that
 * is a STATE of one of those colours (`--primary-hover`, `--secondary-active`, `--muted-subtle`)
 * breaks that promise when it maps only to Interlace's own brand file: the host's `--primary` is
 * flag blue, the hover stays Interlace's default, and the page shows two brands. Nothing warns;
 * the flagship consumer found it while adopting release #315 (SheenText's default end colour,
 * `var(--primary-active)`).
 *
 * So a state token in `styles/semantics.css` must read its base colour (`var(--primary)`), for
 * example through `color-mix()`. `KNOWN` lists the four that shipped before this lock. It may only
 * shrink: a new state token that ignores its base fails, and so does a known one that was fixed.
 */

import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { resolve } from "path";

const SEMANTICS = resolve(__dirname, "../styles/semantics.css");

/** shadcn's cssVars: the colours a host sets to brand the system. */
const HOST_VARS = [
  "background",
  "foreground",
  "card",
  "card-foreground",
  "popover",
  "popover-foreground",
  "primary",
  "primary-foreground",
  "secondary",
  "secondary-foreground",
  "muted",
  "muted-foreground",
  "accent",
  "accent-foreground",
  "destructive",
  "border",
  "input",
  "ring",
];

/** Suffixes that name a state or tint of the base colour, not a separate colour a host sets. */
const STATE_SUFFIXES = ["hover", "active", "pressed", "subtle", "subtle-foreground"];

/** Shipped before this lock. Only shrinks. */
const KNOWN = [
  "primary-hover",
  "primary-active",
  "primary-subtle",
  "primary-subtle-foreground",
];

/** Every state token declared in the CSS, with each value it is given. */
export function stateTokens(css: string): Map<string, { base: string; values: string[] }> {
  const out = new Map<string, { base: string; values: string[] }>();
  for (const m of css.matchAll(/^\s*--([a-z0-9-]+)\s*:\s*([^;]+);/gm)) {
    const [, name, value] = m;
    if (name.startsWith("color-") || name.startsWith("interlace-")) continue;
    for (const base of HOST_VARS) {
      const suffix = name.startsWith(`${base}-`) ? name.slice(base.length + 1) : null;
      if (!suffix || !STATE_SUFFIXES.includes(suffix)) continue;
      const entry = out.get(name) ?? { base, values: [] };
      entry.values.push(value.trim());
      out.set(name, entry);
    }
  }
  return out;
}

/** State tokens with at least one value that never reads the base colour. */
export function unfollowed(css: string): string[] {
  return [...stateTokens(css)]
    .filter(([, { base, values }]) =>
      values.some((v) => !new RegExp(`var\\(--${base}\\s*[,)]`).test(v)),
    )
    .map(([name]) => name)
    .sort();
}

describe("host state-token lock", () => {
  it("the matcher still finds a state token that ignores its base (instrument check)", () => {
    const css = `
      :root {
        --secondary-hover: var(--interlace-secondary-hover);
        --muted-subtle: color-mix(in oklab, var(--muted) 60%, transparent);
        --accent-active: color-mix(in oklab, var(--accent-foreground) 20%, var(--card));
        --primary-foreground: var(--interlace-primary-foreground);
      }
      @theme inline { --color-secondary-hover: var(--secondary-hover); }`;
    expect(unfollowed(css)).toEqual(["accent-active", "secondary-hover"]);
  });

  it("every state token of a host colour reads that colour, apart from KNOWN", () => {
    const fresh = unfollowed(readFileSync(SEMANTICS, "utf8")).filter((n) => !KNOWN.includes(n));
    expect(
      fresh,
      "A state token maps only to Interlace's brand, so a host that sets the base colour gets " +
        "two brands. Derive it from the base, e.g. color-mix(in oklab, var(--primary) 85%, " +
        "var(--foreground)).",
    ).toEqual([]);
  });

  it("lists no state token that has been fixed (the known list only shrinks)", () => {
    const current = unfollowed(readFileSync(SEMANTICS, "utf8"));
    expect(
      KNOWN.filter((n) => !current.includes(n)),
      "These state tokens now read their base colour. Remove them from KNOWN.",
    ).toEqual([]);
  });
});
