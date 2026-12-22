---
name: ui-pre-ship-review
description: Self-review of a packages/ui diff before it ships. Use after the work passes locally and before the PR.
---

# Pre-ship self-review

Read your own diff as the reviewer would, cold. Answer each with evidence or fix it.

- Does a consumer who copies this into their tree get a working component, with no repo-internal import?
- Is any state, size or theme (light, dark, high contrast, forced colors, reduced motion) unseen? Open the story.
- Did a lock grow an exemption? Is the reason true?
- A class a consumer would reasonably need and cannot pass: add a prop or variant.
- Every new check, has it been seen to fail on the broken input?
- Alone in a greyscale screenshot, would you know it is ours? If it is quiet on purpose, is it in the
  `QUIET` list of `signature-lock`?
- Smaller? Delete what no caller needs.

Then run the `pr-reviewer` agent on the diff (read-only) and settle what it raises. The agent that wrote the code does not approve it: a human accepts at the gates in `docs/ai-sdlc/AI-SDLC.md`.
