#!/usr/bin/env bash
# Visual regression (VRT) in the pinned Lost Pixel image: the one path CI (cq-vrt.yml) and a
# laptop both take, so they render the same pixels. Build Storybook first.
#
#   npm run vrt                     # compare every mode against the vrt-baselines release
#   VRT_MODE=dark npm run vrt       # one mode (light, dark, rtl)
#   VRT_ONLY=badge npm run vrt      # stories whose id contains "badge"
#   VRT_SHARD=2/6 npm run vrt       # the second of six slices of the stories (CI's split)
#   npm run vrt:update              # re-shoot baselines (Linux only; CI publishes them)
#
# Besides pixels, every shot is checked for layout breakage (sideways scroll, an element past the
# viewport edge): rows land in .lostpixel/<mode>/layout.md and fail a compare run. Update mode
# only prints them, so new widths still get baselines; the next nightly reports them. Widths a story skips on purpose
# (parameters.minViewport) are listed in .lostpixel/<mode>/skipped.md.
set -euo pipefail

here="$(cd "$(dirname "$0")/.." && pwd)"
image="lostpixel/lost-pixel:v3.22.0@sha256:532c197882e7652bad3863fb359adcc0d0ad9d17b1928f0dd1671c607ae674db"
modes="${VRT_MODE:-light dark rtl}"
update=()

if [ "${1:-}" = update ]; then
  # Docker Desktop on a Mac emulates amd64: close, but not the pixels CI judges.
  if [ "$(uname)" = Darwin ]; then
    echo "vrt:update is refused on macOS: run 'gh workflow run cq-vrt.yml -f update_baselines=true'." >&2
    exit 1
  fi
  update=(-e LOST_PIXEL_MODE=update -e VRT_UPDATE=1)
fi

[ -f "$here/storybook-static/index.json" ] || { echo "Build Storybook first: npm run build-storybook" >&2; exit 1; }

# Baselines live in the vrt-baselines release, not in git.
if [ ${#update[@]} -eq 0 ] && [ ! -d "$here/.lostpixel/light/baseline" ]; then
  gh release download vrt-baselines --pattern vrt-baselines.tgz --dir "$here" --clobber
  tar -xzf "$here/vrt-baselines.tgz" -C "$here" && rm "$here/vrt-baselines.tgz"
fi

status=0
for mode in $modes; do
  rm -f "$here/.lostpixel/$mode/layout.md" "$here/.lostpixel/$mode/skipped.md"
  docker run --rm --platform linux/amd64 \
    -v "$here:$here" -e WORKSPACE="$here" -w "$here" \
    -e DOCKER=1 -e LOST_PIXEL_DISABLE_TELEMETRY=1 -e VRT_MODE="$mode" -e VRT_ONLY -e VRT_SHARD ${update[@]+"${update[@]}"} \
    "$image" || status=1
  if [ -s "$here/.lostpixel/$mode/layout.md" ]; then
    echo "Layout broken in $mode ($(wc -l < "$here/.lostpixel/$mode/layout.md") shot problem(s)):" >&2
    cat "$here/.lostpixel/$mode/layout.md" >&2
    [ ${#update[@]} -gt 0 ] || status=1
  fi
done
exit $status
