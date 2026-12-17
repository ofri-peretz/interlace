---
name: visual-evidence
description: Use when a PR changes a .tsx, .jsx or .css file under apps/*/src or packages/ui, to shoot the changed stories at 390 and 1280 px, publish the PNGs and fill the PR's Visual evidence table.
---

# Visual evidence

The `Visual evidence` job (`scripts/check-visual-evidence.mjs`) fails a visual PR whose body lacks a 390 px row and a desktop row, each linking an image that answers 200. The label `no-visual-evidence` skips it and only the owner adds it.

## 1. Which stories

Start Storybook, then list its index:

```bash
cd apps/storybook && npx storybook dev -p 6007 --ci --no-open &
curl -s localhost:6007/index.json | node -e "const i=JSON.parse(require('fs').readFileSync(0));for(const s of Object.values(i.entries))console.log(s.id,s.importPath)"
```

A story is changed when its `importPath` is in `git diff --name-only origin/main...HEAD`, or its file sits beside a changed component. For the full set that CI would run see `apps/storybook/visual/scope.mjs`. Take at most one story per changed component; a page-level story if the change is a page.

## 2. Shoot

```bash
mkdir -p /tmp/ev && for id in <story-ids>; do
  for v in 390,844:390 1280,800:desktop; do
    ./node_modules/.bin/playwright screenshot --viewport-size="${v%%:*}" --wait-for-timeout=4000 \
      "http://localhost:6007/iframe.html?id=$id&viewMode=story" /tmp/ev/$id-${v##*:}.png
  done
done
```

Look at each PNG before publishing; a blank or half-loaded frame is not evidence.

## 3. Publish as an orphan commit

Plumbing, so the working tree and index stay untouched (worked example: `daily/evidence-pr-607`):

```bash
N=<pr-number>; B=daily/evidence-pr-$N; export GIT_INDEX_FILE=$(mktemp -u)
for f in /tmp/ev/*.png; do
  git update-index --add --cacheinfo 100644,$(git hash-object -w "$f"),pr-$N/$(basename "$f")
done
SHA=$(git commit-tree "$(git write-tree)" -m "docs: visual evidence for PR $N

Verified-by: screenshots captured from Storybook at 390 and 1280 px")
unset GIT_INDEX_FILE; git push origin "$SHA:refs/heads/$B"
```

The push runs the hooks. A hook failure is the finding; fix it, never skip it.

## 4. Fill the table

Link by commit sha so the image outlives the branch: `https://raw.githubusercontent.com/<owner>/<repo>/<SHA>/pr-<N>/<id>-390.png`. Put one row per viewport per story under `## Visual evidence` in the PR body (`gh pr edit <N> --body-file`), then confirm with `node scripts/check-visual-evidence.mjs --body <file> --files <paths>` that it passes.

Related: `ui-storybook-play-vrt`, `ui-pre-ship-review`.
