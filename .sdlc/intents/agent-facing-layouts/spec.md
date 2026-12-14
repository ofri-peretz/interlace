# Spec: agent-facing layouts

## Design

Seven source files in `packages/ui/src/{patterns,primitives}` plus one template, each a registry item,
each driven by props (a scripted transcript, a list of logos, a list of metrics). Motion uses the
existing `motion-token` and `use-reduced-motion` lib items; no new dependency.

Rejected: a separate "marketing kit" package with its own tokens. It splits the **Token layers** and
breaks the one-registry rule in PRINCIPLES.md.

## Reference patterns, and where each lands

| Pattern | Seen on | Lands in |
| --- | --- | --- |
| Agent run as UI: step lines, status, `+9 -3` counts | Claude Code, Codex, Contour | `agent-run` |
| Changed-files review panel | Codex | `diff-panel` |
| Terminal transcript beside the product view | Claude Code, Codex CLI | `terminal-replay` |
| Install command as the hero's primary action, docs as secondary | Vercel, Clerk, Claude Code | `install-hero` |
| Logo strip right after the hero | Clerk, Port, Claude Code | `logo-strip` |
| Metrics band | Port, Vercel, Contour | `metric-band` |
| Copy page as Markdown, Open in Claude/ChatGPT, `.md` twin | Port docs, Geist | `page-actions` + route |
| Announcement bar, FAQ, pricing with free tier | Port, Clerk, Vercel | existing `banner`, `faq`, `pricing-table` |

## Steps

Each step's command fails on today's `main` and passes after the step.

1. **Glossary** (done in the spec PR). Add **Template** to `GLOSSARY.md`: "A whole page in `packages/ui/src/templates`
   composed of **Blocks** and patterns, served as `registry:block`." Proof:
   `grep -c '^\*\*Template\*\*' GLOSSARY.md` prints 1.
2. **`install-hero`** in `packages/ui/src/patterns/install-hero.tsx`: headline ≤ 12 words, one copyable
   command (reuses `install-prompt`), secondary docs link, optional visual slot. Proof:
   `npx vitest run --root packages/ui __tests__/install-hero.test.tsx` (copy button writes the exact command;
   axe clean).
3. **`terminal-replay`** in `packages/ui/src/patterns/terminal-replay.tsx`: plays `{prompt, output}[]`
   line by line; under reduced motion renders the final state at once; a pause control. Proof:
   `npx vitest run --root packages/ui __tests__/terminal-replay.test.tsx`.
4. **`agent-run`** in `packages/ui/src/patterns/agent-run.tsx`: a compound component
   (`AgentRun.Step`, `AgentRun.Status`, `AgentRun.Diff`), with status `queued | running | done | failed`
   announced through `aria-live="polite"`. Proof: `npx vitest run --root packages/ui __tests__/agent-run.test.tsx`.
5. **`diff-panel`** in `packages/ui/src/patterns/diff-panel.tsx`: changed-files list with `+n -m` counts
   and an expandable unified diff, keyboard navigable per KEYBOARD_PHILOSOPHY. Proof:
   `npx vitest run --root packages/ui __tests__/diff-panel.test.tsx`.
6. **`logo-strip`** and **`metric-band`** in `packages/ui/src/patterns/`: static, no marquee (a marquee
   breaks the 200ms entry ceiling and reduced motion). `metric-band` reuses `stat-group`. Proof:
   `npx vitest run --root packages/ui __tests__/logo-strip.test.tsx __tests__/metric-band.test.tsx`.
7. **`page-actions`** in `packages/ui/src/primitives/page-actions.tsx` (Copy as Markdown, Open in
   Claude, Open in ChatGPT; the last two open a prefilled prompt with the page URL), wired into
   `docs-page-template`, plus a `<page>.md` route in `apps/registry`. Proof: the primitive's test, and
   `curl -fsS http://localhost:3000/docs/button.md | head -1` starts with `# `.
8. **`devtool-landing-template`** in `packages/ui/src/templates/`: the section order from Outcome 2,
   each in a `SectionBoundary`. Proof: `npx vitest run --root packages/ui __tests__/devtool-landing-template.test.tsx`
   asserts the order.
9. **Registry and stories.** Register all eight in `apps/registry`; add a story each under
   `apps/storybook/src/stories/{blocks,templates}`. Proof: `node apps/registry/build-registry.mjs --check`
   and `npm run build -w apps/storybook`.

## Checks

- **Motion lock test**, `packages/ui/__tests__/motion-budget-lock.test.tsx`: renders each new block
  with `prefers-reduced-motion: reduce` and asserts no running `getAnimations()`; without it, asserts
  every animation's duration ≤ 200ms and summed stagger ≤ 150ms. Proven red by first running it
  against a fixture block with a 600ms fade.
- **Minimum viewport**: each new item declares `MIN_VIEWPORT = 320` and joins
  `primitives-min-viewport-lock.test.tsx`.
- **Registry e2e install** (existing CI job) installs the seven new items into a fresh Next app and
  builds it.
- **VRT** (existing nightly Lost Pixel CQ run) picks the new stories up with no config change.

## Open decisions

1. **Dark or light default for the template.** Default: follow the theme (light `:root`, as today).
   Most of the reference agent pages are dark-first; say so to make the template dark.
2. **Prefilled "Open in Claude/ChatGPT" URLs** depend on each vendor's query-string format, which can
   change. Default: ship them and cover each with a URL-shape test; drop one if it breaks.
3. **Orion.** Default: leave it out until you send the URL.
4. **Screenshot pass.** The research read page text only, so type, color and motion on the reference
   sites are not measured. Default: build from MOTION_ and TYPOGRAPHY_PHILOSOPHY and skip the pass.
