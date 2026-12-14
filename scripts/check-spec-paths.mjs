#!/usr/bin/env node
/**
 * Spec-path gate. A spec.md that tells a builder to put a file where nothing picks it up wastes the
 * build: vitest collects only `packages/ui/__tests__/**`, and `packages/ui/src/blocks/` holds only
 * deprecated re-export shims (new components go in `patterns/`, `primitives/` or `templates/`).
 *
 * Every `packages/ui/...` path in a spec under `.sdlc/intents` or `docs/intents` must:
 *   - put a `*.test.*` file under `packages/ui/__tests__/`;
 *   - not name a file in `packages/ui/src/blocks/` that does not already exist (the shims).
 * `{a,b}` braces are expanded first.
 *
 *   node scripts/check-spec-paths.mjs [--root <dir>]
 */
import { readFileSync, readdirSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const argRoot = process.argv.indexOf("--root");
const ROOT =
  argRoot > -1
    ? path.resolve(process.argv[argRoot + 1])
    : path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const expand = (p) => {
  const m = p.match(/\{([^{}]+)\}/);
  return m ? m[1].split(",").flatMap((alt) => expand(p.replace(m[0], alt))) : [p];
};

const specs = [".sdlc/intents", "docs/intents"].flatMap((dir) => {
  const base = path.join(ROOT, dir);
  return existsSync(base)
    ? readdirSync(base)
        .map((d) => path.join(dir, d, "spec.md"))
        .filter((f) => existsSync(path.join(ROOT, f)))
    : [];
});

const errors = [];
for (const spec of specs) {
  const text = readFileSync(path.join(ROOT, spec), "utf8");
  for (const [raw] of text.matchAll(/packages\/ui\/[^\s`'")]+/g)) {
    for (const p of expand(raw.replace(/[.,:;]+$/, ""))) {
      if (/\.test\.[a-z]+$/.test(p) && !p.startsWith("packages/ui/__tests__/"))
        errors.push(`${spec}: ${p} is never collected; tests live in packages/ui/__tests__/`);
      else if (p.startsWith("packages/ui/src/blocks/") && !existsSync(path.join(ROOT, p)))
        errors.push(`${spec}: ${p}: src/blocks holds only deprecated shims; use src/patterns/`);
    }
  }
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log(`spec paths ok (${specs.length} specs)`);
