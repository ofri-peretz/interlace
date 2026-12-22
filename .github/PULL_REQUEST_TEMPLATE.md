<!-- hookset:pr-checklist v1. Canonical copy: burgee packages/hookset/claude/github/. Repo-specific items go at the bottom. -->

## Why

<!-- One or two sentences from the user's side: what is wrong or missing today. Link the issue. -->

Intent / spec: <!-- .sdlc/intents/<slug>/ link, or "none: trivial change" -->

## What changed

<!-- The change in a few bullets. Name new domain terms and where GLOSSARY.md defines them. -->

## How this was checked

<!-- Paste commands and their real output. "Tests pass" with no output does not count. -->

| Check | Command | Result |
| ----- | ------- | ------ |
|       |         |        |

## Checklist

Tick each box, or strike it through (`~~item~~`) and give the reason it doesn't apply.

- [ ] Title is a Conventional Commit (`type(scope): subject`), and every commit has a `Verified-by:` line
- [ ] Planned first: a linked intent/spec, or the change is one obvious edit
- [ ] Red first: a test or check that fails on the old code, with its output pasted above
- [ ] Green: the same command passes now, with output pasted; the test was not edited to pass
- [ ] Regression guard: a check that would catch this again, proven red on the unfixed state
- [ ] Ran it as a user would (the `verify` skill), not only the unit tests
- [ ] No new dependency outside the family, and no secret, token or personal data in the diff
- [ ] Docs, README and changeset updated for anything a user can notice
- [ ] `npx hookset check` passes (hooks, skills, context budget)
- [ ] CI green, every review thread fixed or answered with evidence, then resolved
- [ ] Auto-merge on (`gh pr merge --auto --squash`), except for `chore(release)` PRs and drafts

<!-- Repo-specific checks below this line. -->

## Components

<!-- Registry item names this touches, for example `button`, `dialog`. -->

- [ ] `npm run ci:local` passes
- [ ] No generated output under `apps/registry/public/` (the release commits it)
- [ ] Category added in `apps/registry/registry-categories.json` for a new component
- [ ] Changeset added (`npm run changeset`) if `packages/ui` changed
- [ ] Stories cover every new state

Signature: <!-- where the thread appears and its verb (draw or decode), or "quiet" and why -->

## Visual evidence

<!-- Required when the PR changes a .tsx, .jsx or .css file under apps/*/src or packages/ui
(scripts/check-visual-evidence.mjs). Link a PNG, GIF or video per row; the check fetches each
link. Motion (effects/, animations) needs a GIF or video in at least one row: a still cannot
show it. No visual change? Delete this section. The `visual-evidence` skill (`/visual-evidence`) shoots, publishes and fills it. -->

| Viewport | Route | Screenshot or GIF |
| -------- | ----- | ---------- |
| 390      |       |            |
| 1280     |       |            |
