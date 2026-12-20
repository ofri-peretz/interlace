---
name: ui-testing-vitest-rtl-axe
description: Unit tests for packages/ui with Vitest, Testing Library and axe. Use when writing or changing a test under packages/ui/__tests__.
---

# Vitest, RTL, axe

- Query as a user does: `getByRole` with a name first, then label, then text. `getByTestId` only when nothing a user perceives distinguishes the node.
- Drive with `userEvent`, not `fireEvent`; await it.
- Assert behaviour (what the user sees or what a callback receives), not class names or DOM shape.
- Add one `axe` pass per component state that changes the tree.
- No real timers: `vi.useFakeTimers()` and advance them. `ui-hygiene/no-real-timers` and `truepass/no-fixed-sleep` fail the build otherwise; a genuine zero-delay flush inside `act` takes a disable comment with a reason.
- `truepass` fails `.only`, retries and unexplained skips. A failing test is the finding: change the code.
- A fix needs a test that fails on the unfixed code. Prove it: revert the fix, watch it fail, restore.

Run: `npm run test -w @interlace/ui -- <file>`. Lock tests (`*-lock.test.*`) read source, so they are cheap and run in CI on every PR.
