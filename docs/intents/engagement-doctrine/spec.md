# Spec: engagement doctrine and its check

Status: draft. Intent: [intent.md](./intent.md). Gaps: [gaps.md](./gaps.md).
Read against `interlace` `origin/main` 96a986ef on 2026-12-06.

## Requirements

1. `docs/philosophies/ENGAGEMENT_PHILOSOPHY.md` lists rules `| ENG-n |` numbered 1..N without gaps,
   each row citing a year (19xx/20xx) or marked `| inference | hypothesis |`.
2. Every `apps/<app>/` has an `ENGAGEMENT.md` with the lines `Activation event:` and `Primary CTA:`.
3. No file under `packages/ui/src` or `apps/*/src` (tests and stories excluded) drives motion from
   JS without reading the reduced-motion setting.
4. A known gap is listed in `scripts/check-engagement.allow.json` with a reason naming `gaps.md`;
   a listed entry that passes fails the check.
5. The sibling philosophies (UX, MOTION, CTA) link to the new doctrine.

## Design

- `scripts/check-engagement.mjs`, zero dependencies, `--root <dir>` for tests. One pass over the
  source tree, regexes for rule A, a line check for rule B, a table scan for rule C.
- Wired into `lefthook.yml` pre-push (`engagement`), `package.json` (`check:engagement`,
  `check:engagement:test`) and `.github/workflows/ci.yml` after `contract:test`.
- `apps/landing`, `apps/registry`, `apps/storybook` get an `ENGAGEMENT.md` now; `apps/npm` is G1.

## Verification

- `npm run check:engagement` → `check-engagement: ok (1 known gap(s) …)`.
- `npm run check:engagement:test` → 5 pass, 0 fail: sound tree, rule A, rule B, rule C, allowlist.
- Rule 4 proof: on 96a986ef, before the doctrine and the `ENGAGEMENT.md` files existed, the check
  exited 1 with 5 problems (4 apps missing `ENGAGEMENT.md`, doctrine missing).

## Rejected alternatives

- **Fold the rules into UX_PHILOSOPHY.md.** It would double that file and mix craft with funnel;
  a sibling doc with back-links keeps each one readable.
- **Hard fail on `apps/npm` now.** It would block the redesign session's pushes; the allowlist
  records the gap and fails once it is fixed so the entry is removed.
- **Check CSS motion too.** The preflight clamps every CSS animation under reduce and
  motion-contract-lock already guards that.
- **Add an analytics SDK to emit activation events.** Breaks the zero-dependency principle;
  deferred to its own intent.

## Out of scope

- Fixing the `packages/ui` gaps (later loop iterations, one PR each).
- Anything in `apps/npm` or `packages/ui/src/charts/xy-chart.tsx`.
