#!/usr/bin/env bash
# Run the visual specs inside the official Playwright image whose version is
# the one installed here, so a laptop, a cloud agent and CI all render the
# same pixels. Extra arguments go to `playwright test`, e.g.
#   npm run visual:docker -- --update-snapshots
#   npm run visual:docker -- --project=matrix --grep "Button"
set -euo pipefail

here="$(cd "$(dirname "$0")/.." && pwd)"   # apps/storybook
root="$(cd "$here/../.." && pwd)"          # repo root (node_modules live here)
# The lockfile says which version gets installed, so `--pull` can run before the install.
version="$(node -p "require('$root/package-lock.json').packages['node_modules/@playwright/test'].version")"
image="mcr.microsoft.com/playwright:v${version}-noble"

if [ "${1:-}" = --pull ]; then
  exec docker pull -q "$image"
fi

if [ ! -f "$here/storybook-static/index.json" ]; then
  echo "No storybook-static build. Run: npx turbo run build-storybook --filter=@interlace/storybook" >&2
  exit 1
fi

exec docker run --rm --ipc=host --init \
  --user "$(id -u):$(id -g)" \
  -e HOME=/tmp \
  -e CI="${CI:-}" \
  -e INTERLACE_VISUAL_DOCKER=1 \
  -e BENCH_INPLACE="${BENCH_INPLACE:-}" \
  -e BENCH_REUSE="${BENCH_REUSE:-}" \
  -e BENCH_NOROUTE="${BENCH_NOROUTE:-}" \
  -e INTERLACE_VISUAL_SCOPE="${INTERLACE_VISUAL_SCOPE:-}" \
  -v "$root:$root" \
  -w "$here" \
  "$image" \
  npx --no playwright test "$@"
