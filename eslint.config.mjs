/**
 * Root ESLint flat-config for the Interlace community repo.
 *
 * Interlace ecosystem — à-la-carte dogfooding. Each plugin is wired separately
 * via its OWN `recommended` preset (NOT the @interlace/eslint-config meta-config).
 *
 * Layers:
 *  1. Global ignores — dist, .next, turbo cache, oxlint shim tooling, etc.
 *  2. react-a11y recommended — WCAG 2.1 A/AA gates on all TSX (pre-existing).
 *  3. react-features (hand-wired) — React best-practice / perf / security on
 *     TSX. Published `recommended` is broken for flat config (categorized
 *     rule names under a `@eslint/react-features` namespace), so rules are
 *     listed explicitly with flat `react-features/*` names. no-unknown-property
 *     is off — false positive on custom component props without type-aware
 *     linting (815 hits across this codebase; see git history).
 *  4. À-la-carte security + quality presets (8 plugins with a working flat
 *     `configs.recommended` we spread as-is):
 *       security: browser-security, secure-coding, node-security
 *       quality:  conventions, import-next, modernization, modularity, reliability
 *  5. Hand-wired maintainability + operability — these two ship a BROKEN
 *     published `recommended` (doubled-namespace / categorized rule names flat
 *     config can't resolve), so their rules are listed explicitly.
 *  6. Baseline (non-blocking) — first-run interlace ERRORs downgraded to `warn`
 *     so PRs aren't blocked on pre-existing findings. Ratchet to `error` as the
 *     codebase is cleaned. See agents memory: eslint-dogfooding-doctrine.
 *
 * Each workspace may still layer its own config on top for framework-specific
 * overrides (next, storybook, react), but these root rules apply everywhere.
 *
 * NOTE: eslint-plugin-react-features componentApi preset (R5/R6/R8/R11/R12/
 * R18/R19 from the interlace-component skill) is not yet published to npm.
 * Add it once the next react-features release ships those `componentApi/*`
 * rules: `{ ...reactFeatures.configs.componentApi, files: ['packages/ui/**\/*.tsx'] }`.
 */

import tsParser from "@typescript-eslint/parser";
import tsPlugin from "@typescript-eslint/eslint-plugin";

import reactA11y from "eslint-plugin-react-a11y";
import reactFeatures from "eslint-plugin-react-features";
import reactHooks from "eslint-plugin-react-hooks";

// À-la-carte clean presets — spread each plugin's OWN flat recommended.
import { configs as browserSecurityCfg } from "eslint-plugin-browser-security";
import { configs as secureCodingCfg } from "eslint-plugin-secure-coding";
import { configs as nodeSecurityCfg } from "eslint-plugin-node-security";
import { configs as conventionsCfg } from "eslint-plugin-conventions";
import { configs as importNextCfg } from "eslint-plugin-import-next";
import { configs as modernizationCfg } from "eslint-plugin-modernization";
import { configs as modularityCfg } from "eslint-plugin-modularity";
import { configs as reliabilityCfg } from "eslint-plugin-reliability";

// Default imports — hand-wired below (broken published `recommended`).
import maintainability from "eslint-plugin-maintainability";
import operability from "eslint-plugin-operability";

// truepass (test integrity) — its own flat preset, scoped to test files below.
import { configs as truepass } from "truepass/eslint";

/** All TSX files across apps and packages (excluding build artefacts). */
const TSX_FILES = ["apps/**/*.tsx", "packages/**/*.tsx"];

/** Every test file truepass reads: `*.test.*`, `*.spec.*` and anything under `__tests__`. */
const TEST_FILES = [
  "**/*.{test,spec}.{ts,tsx,mts,cts,js,jsx,mjs,cjs}",
  "**/__tests__/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}",
];

export default [
  // ── 1. Global ignores ──────────────────────────────────────────────────────
  {
    ignores: [
      "**/dist/**",
      "**/.next/**",
      "**/out/**",
      "**/.turbo/**",
      "**/node_modules/**",
      "**/storybook-static/**",
      "**/coverage/**",
      "**/test-results/**",
      "**/playwright-report/**",
      // Synced from interlace/docs-baseline (agents repo) — auto-generated,
      // fix upstream, not here. Mirrors the blog's `.interlace/**` carve-out.
      "**/.interlace/**",
      // oxlint JS-plugin shims — CJS tooling, not app source (legit `require`).
      "**/tools/oxlint-plugins/**",
      // Agent scratch space, including nested git worktrees. Linting a worktree
      // means linting a SECOND COPY of this repo from inside itself: it
      // produced 9,100 warnings and 13 errors that were duplicates of the
      // findings in the real tree, which is how a genuine error hides — the
      // signal was there, buried in a report nobody could read to the end.
      "**/.claude/**",
    ],
  },

  // ── 1b. TypeScript parser ──────────────────────────────────────────────────
  // The interlace plugins (react-a11y, react-features, the security/quality
  // presets) all run against TS/TSX. Without a TS-aware parser eslint chokes on
  // `as`, generics, type-only syntax. We use the non-type-checked parser (no
  // `project` service) — fast, and sufficient for every rule we wire here.
  {
    files: ["**/*.ts", "**/*.tsx", "**/*.mts", "**/*.cts"],
    // Register the @typescript-eslint plugin (parser + rule namespace) without
    // turning any of its rules on — this keeps pre-existing inline
    // `eslint-disable @typescript-eslint/*` directives in real source valid.
    plugins: { "@typescript-eslint": tsPlugin },
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        ecmaFeatures: { jsx: true },
      },
    },
  },

  // ── 2. Accessibility (react-a11y recommended) ──────────────────────────────
  // configs.recommended already includes the plugin registration.
  // We override `files` so this config only runs on TSX, not JS/TS utilities.
  {
    ...reactA11y.configs.recommended,
    files: TSX_FILES,
  },

  // ── 2b. Rules of Hooks ─────────────────────────────────────────────────────
  // Added 2026-08-11, and the gap it closes is the point: this repo ships 64
  // React primitives and had NO rules-of-hooks rule at all. `react-features`
  // provides `hooks-exhaustive-deps` — the deps-array rule — which reads like
  // the hooks rule and is not it. Nothing checked that a hook was called
  // unconditionally.
  //
  // Found by `badge.tsx`, which called `useRender` after a `loading` early
  // return. That one happened not to throw (Base UI's `useRenderElement`
  // occupies a hook slot on every path), which is exactly why a lint rule is
  // the right gate and a test is not: the violation is real whether or not the
  // current version of a dependency tolerates it, and no runtime assertion can
  // see it until the day it stops being tolerated.
  //
  // Only `rules-of-hooks`. The plugin's v7 line also ships the React Compiler
  // diagnostics (`purity`, `immutability`, `set-state-in-effect`, …); those are
  // a separate, much larger conversation and enabling them wholesale here would
  // bury the one rule that has a known violation behind hundreds of new ones.
  {
    files: TSX_FILES,
    plugins: { "react-hooks": reactHooks },
    rules: {
      "react-hooks/rules-of-hooks": "error",
    },
  },

  // ── 3. React best-practices (react-features) ───────────────────────────────
  // react-features ships a BROKEN published `recommended` (rule names like
  // `@eslint/react-features/react/jsx-key` that flat config can't resolve and
  // which crash the whole run), so it is hand-wired with explicit flat names.
  // no-unknown-property is OFF (not warn): without type-awareness it can't
  // distinguish custom React component props from unknown DOM attributes and
  // produced 815 false positives across this codebase (icon, title, href,
  // etc. on custom components). Re-enable once type-aware linting is wired.
  {
    files: TSX_FILES,
    plugins: { "react-features": reactFeatures },
    rules: {
      "react-features/jsx-key": "error",
      "react-features/no-children-prop": "warn",
      "react-features/no-danger": "warn",
      "react-features/no-string-refs": "error",
      "react-features/no-unknown-property": "off",
      "react-features/hooks-exhaustive-deps": "warn",
      "react-features/jsx-no-target-blank": "error",
      "react-features/jsx-no-script-url": "error",
      "react-features/jsx-no-duplicate-props": "error",
      "react-features/no-danger-with-children": "error",
      "react-features/no-deprecated": "warn",
      "react-features/no-unnecessary-rerenders": "warn",
      "react-features/react-render-optimization": "warn",
    },
  },

  // ── 4. À-la-carte security + quality recommended presets ───────────────────
  browserSecurityCfg.recommended,
  secureCodingCfg.recommended,
  nodeSecurityCfg.recommended,
  conventionsCfg.recommended,
  importNextCfg.recommended,
  modernizationCfg.recommended,
  modularityCfg.recommended,
  reliabilityCfg.recommended,

  // ── 5. Hand-wired: maintainability + operability (broken published recommended)
  {
    plugins: { maintainability, operability },
    rules: {
      "maintainability/cognitive-complexity": "warn",
      "maintainability/identical-functions": "warn",
      "maintainability/max-parameters": "warn",
      "operability/no-console-log": "warn",
      "operability/no-debug-code-in-production": "warn",
      "operability/no-verbose-error-messages": "warn",
    },
  },

  // ── 6. Baseline (non-blocking) ─────────────────────────────────────────────
  // First-run interlace backlog stays at `warn` so PRs aren't blocked on
  // pre-existing findings — run both linters every PR without the friction.
  // Every rule below is an interlace rule that actually fired at ERROR level on
  // the first full run (eslint apps packages); each is downgraded to `warn`.
  // Ratchet each back to `error` as the codebase is cleaned.
  // See agents memory: eslint-dogfooding-doctrine ("baseline-then-ratchet").
  //
  // NOTE: `import-next/no-unresolved` fires ~311× purely as resolver noise —
  // the design-system sources use extensionful ESM relative imports
  // (`'../primitives/button.js'`, the compiled path) which the plugin's default
  // resolver can't map back to the on-disk `.ts`. Warn until a TS-aware import
  // resolver is wired; not a real backlog.
  {
    rules: {
      "import-next/no-unresolved": "warn",
      "import-next/no-duplicates": "error",
      "import-next/no-self-import": "error",
      "modularity/no-external-api-calls-in-utils": "warn",
      "browser-security/detect-mixed-content": "error",
      "browser-security/no-http-urls": "error",
      "browser-security/no-clickjacking": "warn",
      "secure-coding/no-hardcoded-credentials": "error",
      "secure-coding/no-improper-sanitization": "error",
      "secure-coding/no-xpath-injection": "error",
      "node-security/no-math-random-crypto": "error",
      "node-security/no-ssrf": "error",
      "reliability/require-network-timeout": "warn",
      // Raised to error by the 2026-11-17 majors' presets; pre-existing, so baselined here.
      // Polynomial (not exponential) backtracking in build scripts and metadata parsers
      // that read repo-owned Markdown — true positives on trusted input. 18 sites.
      "secure-coding/no-redos-vulnerable-regex": "warn",
      // New conventions rules, true positives: 6 raw cross-property hrefs that should go
      // through buildUtmHref, and 2 `utm_medium=about` outside the taxonomy.
      "conventions/no-raw-cross-property-href": "warn",
      "conventions/utm-taxonomy": "warn",
      // Every one of the 21 empty catches carries a comment saying why it is safe to
      // swallow (storage blocked, clipboard rejected, analytics pre-init), but
      // allowWithComment only accepts 15 magic words, so 18 still report
      // (FP ofri-peretz/eslint#1554). Back to error once that ships.
      "reliability/no-silent-errors": ["warn", { allowWithComment: true }],
    },
  },
  // Lock tests read repo-relative paths built from `__dirname` plus a listing
  // of a fixed directory (`docs/philosophies`, `src/stories/**`). The
  // node-security path-traversal rules treat any `readdirSync`-derived name as
  // untrusted input, so a build-time drift lock trips CWE-22 at ERROR. There is
  // no request-derived path within a mile of this code and none of it ships.
  // Scoped OFF for `__tests__` only — both rules stay at ERROR everywhere else,
  // including every file that actually runs in an app.
  {
    files: ["**/__tests__/**/*.{ts,tsx,mts}"],
    rules: {
      "node-security/detect-non-literal-fs-filename": "off",
      "node-security/no-arbitrary-file-access": "off",
    },
  },
  // TSX-scoped baseline (react-a11y + react-features ERRORs → warn).
  {
    files: TSX_FILES,
    rules: {
      "react-features/jsx-key": "warn",
      "react-features/jsx-no-target-blank": "warn",
      "react-a11y/role-supports-aria-props": "error",
      "react-a11y/click-events-have-key-events": "warn",
      "react-a11y/interactive-supports-focus": "error",
      "react-a11y/alt-text": "error",
      "react-a11y/anchor-has-content": "warn",
      "react-a11y/heading-has-content": "warn",
    },
  },

  // ── 7. Test integrity (truepass recommended, at error) ─────────────────────
  // A focused test, a skip with no reason, a fixed sleep or a retry lets a suite
  // report green while checking less. All four rules run at ERROR on test files.
  // Findings that predate this are held in each workspace's
  // `eslint-suppressions.json` (ESLint's own suppressions ratchet): a new one
  // fails lint, and a fixed one must be pruned (`eslint . --prune-suppressions`).
  // `truepass diff` runs at pre-push, as the hookset preset's test-integrity
  // station (`npm run hook:test-integrity`). Locked by
  // packages/ui/__tests__/truepass-dogfood-lock.test.ts.
  {
    ...truepass.recommended,
    files: TEST_FILES,
  },
];
