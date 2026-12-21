---
name: ui-commit-preflight
description: What to run and write before committing a packages/ui change. Use before every git commit that touches packages/ui.
---

# Commit preflight

1. `git diff --stat`: nothing generated, no `node_modules` link, no stray file.
2. Format and lint run on commit (oxfmt, oxlint, the private-refs check). The hooks are the gate (lefthook.yml); a failure names the fix.
3. `npm run ci:local` is the only check equal to CI. It takes minutes; run commit and push with `run_in_background`.
4. Message: `type(scope): subject`, scope a directory under packages, apps or tools (or ci, deps, release, docs, workspace). Body says why. Trailers: `Verified-by:` with the command you ran and what it showed, then the co-author line.
5. Public repo: no employer, customer or internal-tool names in code, comments, fixtures or messages. `npm run check:private-refs -- --staged` checks it.
6. A behaviour change has its changeset (`ui-changesets`).
