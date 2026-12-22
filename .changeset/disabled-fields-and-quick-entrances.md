---
'@interlace/ui': minor
---

A disabled `ToolbarInput` looks disabled. `Reveal`, `SplitText` and `StaggerList` arrive in 200ms by default, and their pieces share a 150ms stagger window instead of adding a delay each. A new item in `FlipGroup`, the sent message of `SocialSignIn` and the tick of `SetupChecklist` keep to the same 200ms ceiling. Pass `duration` or `step` to keep the old timing.

Components: toolbar, reveal, split-text, stagger-list, flip-group, social-sign-in, setup-checklist
