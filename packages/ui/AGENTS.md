# AGENTS.md: packages/ui

`@interlace/ui`, the source the registry copies into consumers' trees. Root: [AGENTS.md](../../AGENTS.md).

- `src/primitives/`, `src/lib/`, `styles/` (tokens in `brand/`), `__tests__/` (`*-lock.test.*` read source and fail on a broken rule). Stories and visual runs: `apps/storybook`.
- Verify from the root: `npm run check:contrast`, `check:css-support`, `lint` (our `ui-hygiene` rules), `ci:local`.
- Skills: the `ui-*` set, indexed in `ui-skill-authoring`; design rules in `interlace-craft`.
- A change needs a changeset and a check that fails without it.
