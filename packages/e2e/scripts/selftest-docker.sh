#!/usr/bin/env bash
# Run the kit's own end to end (selftest/) inside the official Playwright image whose version is the
# one installed here, as the storybook visual job does, so a laptop, an agent and CI run the same
# browser. Extra arguments go to `playwright test`, e.g.
#   npm run selftest -- --grep "broken-reflow"
set -euo pipefail

here="$(cd "$(dirname "$0")/.." && pwd)"   # packages/e2e
root="$(cd "$here/../.." && pwd)"          # repo root (node_modules live here)
version="$(node -p "require('$root/node_modules/@playwright/test/package.json').version")"
image="mcr.microsoft.com/playwright:v${version}-noble"

exec docker run --rm --ipc=host --init \
  --user "$(id -u):$(id -g)" \
  -e HOME=/tmp \
  -e CI="${CI:-}" \
  -v "$root:$root" \
  -w "$here" \
  "$image" \
  node "$root/node_modules/@playwright/test/cli.js" test -c selftest/playwright.config.ts "$@"
