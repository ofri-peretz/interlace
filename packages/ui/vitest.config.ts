import { globSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { configDefaults, defineConfig } from 'vitest/config';

/** `.test.ts` files that touch `document` themselves. */
const DOM_TESTS = ['__tests__/motion-script-token-lock.test.ts'];

/**
 * Files that replace a module. Every other file shares its worker's loaded modules, which is
 * what makes the suite about five times faster, and a replaced module would leak into them.
 */
const OWN_WORKER = globSync('__tests__/**/*.test.{ts,tsx}', { cwd: import.meta.dirname }).filter(
  (file) =>
    /\bvi\.(mock|doMock|resetModules)\(/.test(
      readFileSync(resolve(import.meta.dirname, file), 'utf8'),
    ),
);
const isDom = (file: string) => file.endsWith('.tsx') || DOM_TESTS.includes(file);

/**
 * Vitest configuration for @interlace/ui.
 *
 * The tests in __tests__/ are *structural locks* — static source parsing
 * plus render tests. Starting jsdom cost more than the tests themselves, so
 * only the files that render get it: `.test.tsx`, and the `.test.ts` files
 * named in `DOM_TESTS`. Every other `.test.ts` runs in plain Node.
 *
 * `resolve.conditions` is the load-bearing piece: @base-ui/react exposes
 * subpath modules via package.json `exports` (e.g. `@base-ui/react/use-render`)
 * with `import` / `module` conditions. Without these, Vite returns
 * "Failed to resolve import" for every Base UI subpath.
 */
export default defineConfig({
  plugins: [react()],
  resolve: {
    conditions: ['module', 'import', 'default'],
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'node',
          environment: 'node',
          include: ['__tests__/**/*.test.ts'],
          exclude: [...configDefaults.exclude, ...DOM_TESTS, ...OWN_WORKER],
          pool: 'threads',
          isolate: false,
        },
      },
      {
        extends: true,
        test: {
          name: 'dom',
          environment: 'jsdom',
          include: ['__tests__/**/*.test.tsx', ...DOM_TESTS],
          exclude: [...configDefaults.exclude, ...OWN_WORKER],
          setupFiles: ['__tests__/setup-shared-dom.ts'],
          pool: 'threads',
          isolate: false,
        },
      },
      {
        extends: true,
        test: {
          name: 'node-own',
          environment: 'node',
          include: OWN_WORKER.filter((file) => !isDom(file)),
          pool: 'threads',
        },
      },
      {
        extends: true,
        test: {
          name: 'dom-own',
          environment: 'jsdom',
          include: OWN_WORKER.filter(isDom),
          pool: 'threads',
        },
      },
    ],
    passWithNoTests: false,
    globals: true,
    reporters: ['default'],
    // 32 locks walk the source tree; on a loaded machine with endpoint scanning a walk
    // passes 5 s and the pre-push suite fails on time, not on a finding.
    testTimeout: 20_000,

    /**
     * Coverage ratchet — the `include` glob IS the ratchet.
     *
     * Until now "coverage" in this package meant structural parity locks
     * (`storybook-coverage-lock`, `skeleton-variant-coverage-lock`,
     * `composite-contrast-lock`). Those are good and they stay — but they
     * catch a missing story or an unmeasured contrast pair, never whether a
     * branch executed. Meanwhile every eslint plugin in the sibling monorepo
     * runs v8 at 100/100/100/100, so the DS had no number at all.
     *
     * The rule, borrowed from there: **a category is either in the glob at 100
     * or it is out.** No "87% and rising" — a threshold below 100 only records
     * how much you have stopped caring. Widening the glob is a coverage wave's
     * deliverable; lowering the numbers is not an option the next session gets.
     *
     * In scope: `src/charts/**`, `src/lib/**`, and — as of the primitives wave
     * — 39 of the 69 files in `src/primitives/`. All run in jsdom without a
     * browser, and `charts/scale.ts` / `charts/graph.ts` / the primitives'
     * variant maps are pure arithmetic and lookup — so 100% here is real, not
     * a number propped up by ignore pragmas. There is not one `v8 ignore` in
     * the covered set.
     *
     * PRIMITIVES: WHY A FILE LIST AND NOT `src/primitives/**`
     * ------------------------------------------------------
     * Because 27 of the 62 cannot reach 100 in jsdom today, and the rule above
     * says a file is in at 100 or it is out. Listing them is the honest form:
     * the glob is a ledger of what is actually measured, and adding a file to
     * it is a one-line diff the next wave can make.
     *
     * DO NOT "simplify" the `.ts` line to `src/primitives/*.ts`. Vitest's
     * coverage `include` matches `*.ts` against `.tsx` files as well, so that
     * wildcard silently drags all 27 excluded components back in — the run
     * then reports 97.4% and fails, and the pattern gives no hint why. Both
     * lines below name their files.
     *
     * EXCLUDED, AND WHY
     * -----------------
     *  1. PORTAL OVERLAYS (10 files, ~2,660 lines) — `alert-dialog`,
     *     `context-menu`, `dialog`, `dropdown-menu`, `hover-card`, `popover`,
     *     `select`, `sheet`, `toast`, `tooltip`. Each mounts into
     *     `document.body` via Base UI `Portal` + `Positioner`, whose
     *     floating-ui `autoUpdate` needs `ResizeObserver` (absent in jsdom),
     *     and each has 6–17 popup sub-components that are unreachable until
     *     the surface is opened. `toast` additionally throws Base UI error #66
     *     without a `Toast.Provider` ancestor. These belong in one overlay wave
     *     with a shared setup file, not smuggled in one at a time.
     *
     *  2. BROWSER-API COMPONENTS (5) — `code-block` (`navigator.clipboard`,
     *     absent in jsdom, plus fake timers for the copied-reset),
     *     `toc` (`IntersectionObserver` + `scrollIntoView` + `history.pushState`,
     *     and it imports the portal-based `popover`), `theme-switcher`
     *     (`localStorage` + `matchMedia` + `<html>` mutation AND renders
     *     through `dropdown-menu`), `meteors` (`Math.random()` — not
     *     deterministic — behind a `typeof window === 'undefined'` guard),
     *     `scroll-area` (Base UI ScrollArea requires `ResizeObserver`).
     *
     *  3. INLINE, NO PORTAL (11) — `accordion`, `collapsible`, `form`,
     *     `number-field`, `progress`, `prose`, `radio-group`, `slider`,
     *     `switch`, `tabs`, `toggle`. Mostly Base UI wrappers; `prose` is ours
     *     (a `useLayoutEffect` that tabs-focuses `pre`/`table`, plus a
     *     three-way ref-forwarding branch). These are the NEXT wave and
     *     the cheapest one: `checkbox` and `pagination` are already in at 100,
     *     which proves Base UI form controls do reach it in jsdom given the
     *     `PointerEvent` shim. Left out only for want of session, not for a
     *     reason of principle.
     *
     *  4. `skeleton.tsx` — the one file excluded for a reason worth writing
     *     down. It is 90% mechanically coverable (an `it.each` over
     *     `SKELETON_VARIANTS` walks every arm of `CompositeBody`), but its
     *     `default: return null` is UNREACHABLE through the public API:
     *     `CompositeBody` is only ever called from `CompositeSkeleton`, which
     *     is only reached when `COMPOSITE_VARIANTS.has(variant)`, and the
     *     19 members of that set are exactly the 19 `case` labels. So the
     *     default arm can only be closed by deleting it, by exporting an
     *     internal, or by an ignore pragma. It is defensive code — a variant
     *     added to the set without a matching case renders nothing instead of
     *     crashing — and trading that for a coverage point is the wrong side
     *     of the bargain. It stays out until the arm is reachable.
     *
     * Next waves (DESIGN-SYSTEM-PLAN.md phase 7.2): the inline Base UI
     * wrappers (3), then the overlay wave (1), then patterns → templates.
     */
    coverage: {
      enabled: true,
      provider: 'v8',
      include: [
        'src/charts/**/*.{ts,tsx}',
        // The games' pure cores: day keys, puzzle order, streak arithmetic.
        'src/games/{daily,streak-model,closer-model,share-model,leaderboard-model,tally-model,quiz-model,order-model,qr-model,room-model,duel-model,progress-model,reminder-model,text-safety-model,word-cloud-model,question-board-model,reactions-model,spectrum-model,agenda-model,agenda-sync-model,live-activities-model,groups-model,rating-model,points-model,ranking-model,quadrant-model,typed-answer-model,picture-reveal-model,room-goal-model,prediction-model,dot-vote-model,pin-drop-model,note-board-model,group-model,team-model,breakout-model,pair-model,room-activity-kit,debate-corners-model,exit-ticket-model,check-in-model,sound-cues-model,live-collect-model,live-text-model,live-host-model}.ts',
        'src/patterns/update-feed-model.ts',
        // DataTable: sort order, blanks last, page window, selection.
        'src/patterns/data-table-model.ts',
        // Photo upload: what a file is, what it says about its owner, the plan, the reducer.
        'src/patterns/photo-upload-model.ts',
        // The account control: names and initials, the return-path check, the reducer, the hook, the menu.
        'src/patterns/{account-menu-model,use-account}.ts',
        'src/patterns/account-menu.tsx',
        'src/lib/**/*.{ts,tsx}',
        // The five pure variant/model modules.
        'src/primitives/{button-variants,calendar-model,data-state-model,meter-scale,skeleton-variants}.ts',
        // Booking: the slot picker's pure core (hours, parts of the day, formatting).
        'src/patterns/time-slot-model.ts',
        // Share images: the theme reader, line planning and bidi order, and the card itself.
        'src/patterns/share-image-model.ts',
        // After a session: interest ranking and the commitment follow-up.
        'src/patterns/{interest-model,commitment-model,session-plan-model,recap-model}.ts',
        // Files: the pick-and-drop rules, the drop field, and the profile photo.
        'src/primitives/{file-model.ts,file-drop.tsx}',
        'src/patterns/avatar-upload.tsx',
        // A new member's first steps.
        'src/patterns/setup-checklist.tsx',
        // The 37 components with real render coverage. See the ledger above.
        'src/primitives/{alert,aspect-ratio,avatar,badge,box,breadcrumb,button,callout,card,checkbox,code-editor,container,data-state,direction,focus-ring,grade-badge,grid,input,kbd,label,list,meter,pagination,published-date,reading-time,section,section-boundary,separator,skip-link,spinner,stack,stat-strip,tag,textarea,thread-mark,typography,visually-hidden}.tsx',
        // Patterns with full render coverage — the same ledger rule: a
        // file is in at 100 or it is out, and joining is a one-line diff.
        'src/patterns/{lint-playground,multi-step-form,share-image,thread-steps,tab-bar,app-header,app-header-edge,app-shell,pull-to-refresh,install-prompt,carousel}.tsx',
        // Effects with full render coverage, on the same rule.
        'src/effects/{weave-texture,view-transition,presence}.tsx',
        'src/primitives/choice-card.tsx',
      ],
      exclude: ['**/*.stories.tsx', '**/*.meta.json'],
      thresholds: { lines: 100, statements: 100, functions: 100, branches: 100 },
      reportsDirectory: './coverage',
      reporter: ['text-summary', 'html', 'lcov'],
    },
  },
});
