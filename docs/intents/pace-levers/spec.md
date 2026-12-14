# Spec — pace levers

**Status:** accepted (Ofri merged #582, 2026-12-14); steps 1, 2, 5 built in `feat/pace-bands`. Intent: [intent.md](./intent.md).

## Design

Every lever is a band that `pace.mjs --check` (or one small sibling script) reads, so the daily
`review-pace.yml` run fails until the lever holds. There is no new service and no new dependency.
A stronger model then only changes one line, and the bands show whether it actually helped.

## Rejected alternatives

A dashboard of more metrics. It reports but gates nothing, and the scorecard
([`factory-metrics`](../factory-metrics/intent.md)) already covers reporting.

## Steps

Each step lists the files it touches and the command that proves it done. That command fails today.

1. **Green-rate band.**
   - Files: `scripts/ai-sdlc/pace.mjs` and `.sdlc/bands/pace.json`. Add `greenPctMin: 90`, and make
     `behind()` flag any segment whose last window is below that.
   - Done when: `node scripts/ai-sdlc/pace.mjs --check` names `own: green 67.8% < 90`. Red today: the
     key does not exist.
2. **Upstream acceptance band.**
   - Files: the same two. Add `mergedPerOpenedPctMin: 60`, applied to `upstream` only.
   - Done when: `--check` names `upstream: merges 40.1% of opened < 60`.
3. **Fix the two biggest causes of red checks.** Lands in other repos, linked from here.
   - burgee `fix/cross-spawn-7.1`: the OSV advisories were red on 36 PRs.
   - Interlace's agent PR template gets the `Visual evidence` rows, which were missing on 17 PRs.
   - Done when: the next 30-day window of step 1 reads 90% or more.
4. **Required checks.**
   - Files: new `scripts/ai-sdlc/required-checks.mjs`. For each repo, it compares the checks that
     passed on every one of the last 100 `main` runs with the checks branch protection marks required.
     With `--check` it exits 1 on any stable check that is not required. With `--apply` it sets them.
   - Done when: `node scripts/ai-sdlc/required-checks.mjs --check` exits 0. Red today: the file is
     missing.
5. **Ready queue.**
   - Files: `pace.mjs`. Count the intents whose PR carries `spec-accepted` and that no PR builds yet.
     `--check` fails below `readyMin: 6`.
   - Done when: `--json` has `ready` and the band holds. Red today: `ready` is missing.
   - This is the lever that lets a stronger model go faster. When the queue is empty, agents wait on
     planning, and a faster model only makes them wait longer.
6. **One place to set the model.**
   - Files: `.sdlc/model.json`, holding `{ "review": "<id>", "build": "<id>" }`, and the 6 pinned ids
     it replaces. The pins today: `claude-code-review.yml` in interlace, burgee, eslint, agents and
     serverless, plus burgee `triggerlist-review/action.yml` and eslint `issue-sweep.yml`. Workflows
     read the model id from that file.
   - Done when: `git grep -E 'claude-(opus|sonnet|haiku|fable)-[0-9]' -- .github` finds nothing
     outside `model.json` in each repo. Red today: 6 hits.
7. **Model eval.**
   - Files: new `scripts/ai-sdlc/model-eval.mjs` and `npm run ai-sdlc:model-eval`. It replays the last
     20 closed intents whose spec has red-then-green checks: the model gets the spec on the parent
     commit, and the score is how many of the spec's own checks pass. Results go to
     `.sdlc/evals/models.json`, so a new model's score sits beside the current one's.
   - Done when: `npm run ai-sdlc:model-eval -- --model <current id>` prints a pass count. Red today:
     the script is missing.
   - A model that beats the current one by 2 or more passes gets a PR that changes step 6's
     one line, and that PR goes through the normal review.
8. **ringosec through PRs.**
   - ringosec repos get a ruleset that blocks direct pushes to `main`, and `pace.mjs` counts the
     segment from its first PR.
   - Done when: `gh api repos/ringosec/foundation/rulesets` lists one, and the segment's `merged` is
     above 0.

## Checks

- `node scripts/ai-sdlc/pace.mjs --check` exits 1 today (`own: doubles every 89 days > 30`). Steps 1,
  2 and 5 add three more reasons it fails until each lever holds.
- `review-pace.yml` runs it every day, so a lever that slips turns that run red instead of going
  unnoticed. It does not gate PRs (fast CI ≤ 5 min stays as it is).
- Steps 4, 6 and 7 each add a script with a `--check`, red until built.

## Open decisions

- **Ready-queue floor:** default 6, about two days of build work at today's rate.
- **Model eval cost:** default 20 intents × 1 model per run, run by hand or when a model ships, not
  daily.
- **ringosec ruleset:** `ringosec/foundation` is public, so rulesets are free there. Default: one
  org-level ruleset that blocks direct pushes to `main` in every ringosec repo. This changes what Ofri
  can push, so it is in `QUEUE.md`.
- **Pre-push on a busy machine** is
  [`harness-pre-push-budget`](../harness-pre-push-budget/intent.md). This spec does not repeat it.
