---
name: ui-storybook-play-vrt
description: Stories, play functions and visual baselines for packages/ui. Use when adding or changing a component or a story.
---

# Stories, play, VRT

- One story per state and size that matters; the story is the spec a reviewer reads. Stories live next to the pattern they show, under `apps/storybook`.
- `play` drives what a user does (click, type, tab) and asserts the outcome; a story that only renders proves little.
- axe runs on every story through `apps/storybook/test-runner.ts` (wcag2aa, wcag22aa, best-practice). A known gap goes in `visual/a11y-known.json` with a reason, never a skipped story. `visual/a11y-matrix.spec.ts` repeats it across themes.
- Visual baselines: `npm run visual -w @interlace/storybook`; update with `visual:update` only for an intended change, and look at the diff.
- Only affected stories run in CI: `visual/scope.mjs` walks the module graph from the changed files and writes `visual-scope.json`, which `ci.yml` reads. A component imported by a story is covered automatically; a new entry point is not, so import it from a story.
- Run locally: `npm run storybook -w @interlace/storybook` (port 6006), then `npm run test-storybook -w @interlace/storybook`.
