// node --test scripts/triggerlist-protect.test.mjs
//
// Lock: every pull request runs `triggerlist protect` in CI, in observe mode.
//
// protect flags a PR that edits a gate file (the `gates` in .sdlc/checklist.yaml) together with
// the code those gates judge. The pre-push hook runs it too (`npm run hook:triggerlist`), but a
// clone without hooks never does. It is a step of ci.yml's `typecheck` job, from the shared action
// in ofri-peretz/ts-monorepo-ci, which reads the PR's base SHA (so the gate list is the base
// branch's), warns per flagged PR and has no enforce mode. Held here: ci.yml runs on every PR push
// with no `paths` filter, the step runs even after another gate failed, the action is pinned, and
// the required name fails when the shared job did not pass.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const ci = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');
const job = (id) => ci.split(/\n {2}(?=[\w-]+:\s*\n)/u).find((j) => j.startsWith(`${id}:`)) ?? '';

test('protect runs on every PR push, with no paths filter', () => {
  assert.match(ci, /^on:\n {2}pull_request:\n {4}branches: \[main\]\n/mu);
  assert.doesNotMatch(
    ci,
    /^\s+paths(-ignore)?:/mu,
    'fix: drop the paths filter; a gate and its code can sit anywhere',
  );
  assert.doesNotMatch(job('typecheck'), /^ {4}(if|continue-on-error):/mu);
});

test('the pinned shared action runs before the install, whatever failed before it', () => {
  const shared = job('typecheck');
  assert.match(
    shared,
    /\n {6}- uses: ofri-peretz\/ts-monorepo-ci\/triggerlist-protect@[0-9a-f]{40} [^\n]*\n {8}if: \$\{\{ !cancelled\(\) \}\}\n/u,
  );
  assert.ok(shared.indexOf('/triggerlist-protect@') < shared.indexOf('actions/install'));
  assert.match(shared, /fetch-depth: 0\n/u);
});

test('the required name fails whenever the shared job did not pass', () => {
  const gate = job('triggerlist-protect');
  assert.ok(gate.includes('name: triggerlist protect\n'));
  assert.match(gate, /needs: \[typecheck\]\n/u);
  assert.match(gate, /if: \$\{\{ always\(\) && needs\.typecheck\.result != 'success' \}\}\n/u);
  assert.match(gate, /- run: exit 1\n/u);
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
