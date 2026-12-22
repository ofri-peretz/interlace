---
'@interlace/ui': patch
---

Fewer surprises in copied components.

- `PhotoUpload` reads the current `labels` and `makeId`. After a language switch it kept the old error text until another prop changed.
- `eslint-disable` comments name `react-hooks/exhaustive-deps`, the rule projects have, and say why they are there. Three in `ShareChart` and one each in `TypeAnswer` and `PhotoUpload` are gone, because the code no longer needs them.
- Six looping effects list `gateRef` as a dependency, so the hooks rule no longer warns about them.
- One-off sizes use the standard step (`w-22.5`, not `w-[90px]`). Same pixels, except `CloserGame`'s bar marker: its corner goes from 3px to 2px.

Components: photo-upload, share-chart, type-answer, quiz-question, timer-ring, agenda, duel, interest-signal, flow-field, gradient-mesh, grid-field, sky-backdrop, starfield, thread-lines, tooltip, data-state, featured-icon, skeleton, dropdown-menu, command-palette, timeline, underline-link, closer-game
