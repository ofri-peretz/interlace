// node --test scripts/triggerlist-protect.test.mjs
//
// Lock: every pull request runs `triggerlist protect` in CI, in observe mode.
//
// protect flags a PR that edits a gate file (the `gates` in .sdlc/checklist.yaml) together with
// the code those gates judge. Until this workflow it ran only in the pre-push hook
// (`npm run hook:triggerlist`), which a clone without hooks never runs and which leaves no record
// an enforce decision can be read from. Held: it runs on every PR push with no `paths` filter, it
// protects against the PR's base SHA (so the gate list is the base branch's), and it stays in
// observe mode with a `::warning` per flagged PR. burgee (burgee#1897) and eslint (eslint#1867)
// run the same job.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const WORKFLOW = fileURLToPath(
  new URL('../.github/workflows/triggerlist-protect.yml', import.meta.url),
);
const text = () => readFileSync(WORKFLOW, 'utf8');
// The workflow without its comments, so prose about --enforce is not read as the flag.
const code = () => text().replace(/^\s*#.*$/gmu, '');

test('the protect workflow exists and runs on every PR push, with no paths filter', () => {
  assert.ok(
    existsSync(WORKFLOW),
    `${WORKFLOW} is missing: protect runs only where hooks are installed`,
  );
  assert.match(text(), /^ {2}pull_request:\n {4}types: \[opened, synchronize, reopened\]\n/mu);
  assert.doesNotMatch(
    text(),
    /^\s+paths(-ignore)?:/mu,
    'fix: drop the paths filter; a gate and its code can sit anywhere',
  );
});

test('it protects against the base SHA read from the event', () => {
  assert.match(text(), /BASE_SHA: \$\{\{ github\.event\.pull_request\.base\.sha \}\}/u);
  assert.match(text(), /triggerlist@\d+ protect "\$BASE_SHA"/u);
});

test('it stays in observe mode and leaves a warning to count', () => {
  assert.doesNotMatch(
    code(),
    /--enforce/u,
    'fix: moving protect to --enforce takes a decision first',
  );
  assert.match(text(), /::warning title=triggerlist protect::/u);
});

// A check that matches no test file is not a check: `vitest --config packages/ui/...` from the repo
// root resolves `include` against the root, finds nothing, and never ran for four entries.
test('every vitest check in the checklist points at test files that exist under its --root', () => {
  const checklist = readFileSync(new URL('../.sdlc/checklist.yaml', import.meta.url), 'utf8');
  const commands = checklist.match(/npx vitest run .*/gu) ?? [];
  assert.ok(commands.length > 0, 'no vitest check found: has the checklist format changed?');
  for (const command of commands) {
    const root = command.match(/--root (\S+)/u)?.[1];
    assert.ok(root, `fix: pass --root <package>, not --config, in: ${command}`);
    const files = command.match(/\S+\.test\.tsx?/gu) ?? [];
    assert.ok(files.length > 0, `names no test file: ${command}`);
    for (const file of files) {
      assert.ok(
        existsSync(new URL(`../${root}/${file}`, import.meta.url)),
        `${root}/${file} does not exist`,
      );
    }
  }
});
