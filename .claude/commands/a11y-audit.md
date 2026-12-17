---
description: Audit the a11y of the packages/ui files changed on this branch
---

Load `ui-a11y-contrast-aria`, `ui-a11y-keyboard-focus` and `ui-a11y-motion-states`.

1. `git diff --name-only origin/main -- packages/ui` for the scope.
2. `npm run check:contrast`.
3. Start Storybook (`.claude/launch.json`, "storybook"), then `npm run test-storybook -w @interlace/storybook` for the axe run.
4. Walk each changed component by keyboard and with reduced motion on.
5. Report per component: violations found, fixed, and any exemption added with its reason.
