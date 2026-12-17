---
name: ui-changesets
description: Write the changeset a packages/ui change needs. Use before opening a PR that touches packages/ui.
---

# Changesets

The registry ships copied source, so the changelog is a consumer's only upgrade path. `scripts/require-changeset.mjs` (pre-push and CI) fails a `packages/ui` change without one.

1. `npx changeset`, pick `@interlace/ui`.
2. Bump: `patch` for a fix, `minor` for a new prop, variant or component, `major` for a removed or renamed one.
3. Write the line for the person upgrading: what changed in their tree and what to do. Name the component and the prop.
4. Commit the `.changeset/*.md` with the change. Versions and `CHANGELOG.md` are written by the release PR (`chore(release)`), whose merge publishes to npm, so a person merges it.

Source that is only an annotation (a lint disable comment) is still a `patch`; say so in the line.
