---
name: ui-skill-authoring
description: Write or change a packages/ui skill, and the index of which skill to load. Use when adding a skill or when unsure which one applies.
---

# Skill authoring and index

A skill holds what an agent cannot read from the code: a rule, a command, a trap. If a lock test says it, point at the lock.

- Frontmatter `name` equals the folder; `description` is one sentence of what plus one of when, as the trigger.
- Body under about 40 lines, imperative, one concern. Link to files; do not paste them.
- The design rules live in the `interlace-craft` skill and the `interlace-component` rules R1 to R26; name them here, do not restate them.
- Written for a public repo: no private system names. `npm run check:private-refs` guards it.

Index, by what you are doing:

| Doing | Load |
|---|---|
| colour, tint, icon-only control, landmark | `ui-a11y-contrast-aria` |
| interactive, overlay, focus | `ui-a11y-keyboard-focus` |
| animation, loading, error, disabled | `ui-a11y-motion-states` |
| story, play, baseline | `ui-storybook-play-vrt` |
| writing a test | `ui-testing-vitest-rtl-axe` |
| about to commit | `ui-commit-preflight`, `ui-changesets` |
| about to open the PR | `ui-pre-ship-review`, `visual-evidence` (visual change) |
| running it where a consumer meets it | `verify` |
