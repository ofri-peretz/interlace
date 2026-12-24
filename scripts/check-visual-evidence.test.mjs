import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  isVisual,
  evidenceRows,
  evidenceLinks,
  judge,
  reminder,
} from './check-visual-evidence.mjs';

const IMG = 'https://example.test/shot.png';
const body = (rows) =>
  `## Why\n\nx\n\n## Visual evidence\n\n| Viewport | Shot |\n| --- | --- |\n${rows}\n\n## Checklist\n`;
const BOTH = `| 390 | ![m](${IMG}) |\n| 1280 | ![d](${IMG}) |`;
const media =
  (type, status = 200) =>
  async () => ({
    status,
    ok: status === 200,
    headers: { get: () => type },
  });
const UI = ['packages/ui/src/primitives/button.tsx'];

test('which files are visual', () => {
  assert.equal(isVisual('packages/ui/src/primitives/button.tsx'), true);
  assert.equal(isVisual('packages/ui/styles/page/preflight.css'), true);
  assert.equal(isVisual('apps/landing/src/app/page.tsx'), true);
  assert.equal(isVisual('packages/ui/src/primitives/button.test.tsx'), false);
  assert.equal(isVisual('apps/storybook/src/stories/button.stories.tsx'), false);
  assert.equal(isVisual('packages/ui/src/lib/use-reduced-motion.ts'), false);
  assert.equal(isVisual('docs/philosophies/ENGAGEMENT_PHILOSOPHY.md'), false);
});

test('a PR with no visual change passes without a table', async () => {
  const r = await judge({
    body: '',
    files: ['scripts/x.mjs'],
    draft: false,
    labels: [],
  });
  assert.deepEqual(r.problems, []);
});

test('a visual change without the table fails, naming both viewports', async () => {
  const r = await judge(
    { body: '## Why\n', files: UI, draft: false, labels: [] },
    media('image/png'),
  );
  assert.equal(r.problems.length, 2);
  assert.match(r.problems.join(), /390 px/);
  assert.match(r.problems.join(), /desktop/);
});

test('both rows with live images pass; a missing desktop row fails', async () => {
  assert.deepEqual(
    (await judge({ body: body(BOTH), files: UI, draft: false, labels: [] }, media('image/png')))
      .problems,
    [],
  );
  const r = await judge(
    {
      body: body(`| 390 | ![m](${IMG}) |`),
      files: UI,
      draft: false,
      labels: [],
    },
    media('image/png'),
  );
  assert.deepEqual(r.problems, ['no desktop row with an https image or video link']);
});

test('a dead or non-image link fails', async () => {
  const dead = await judge(
    { body: body(BOTH), files: UI, draft: false, labels: [] },
    media('text/html', 404),
  );
  assert.equal(dead.problems.length, 2);
  assert.match(dead.problems[0], /answers 404/);
  const html = await judge(
    { body: body(BOTH), files: UI, draft: false, labels: [] },
    media('text/html'),
  );
  assert.match(html.problems[0], /text\/html/);
});

test('a commented-out table, a local path or a link outside the section does not count', () => {
  assert.equal(evidenceLinks(`<!--\n${body(BOTH)}\n-->`)[0].url, null);
  assert.equal(evidenceLinks(body('| 390 | ./shot.png |'))[0].url, null);
  assert.equal(evidenceLinks(`## Why\n\n| 390 | ![m](${IMG}) |\n`)[0].url, null);
});

test('user-attachments links and <img> tags count', () => {
  const ua = 'https://github.com/user-attachments/assets/0a1b-2c3d';
  const [m, d] = evidenceLinks(body(`| 390 | ${ua} |\n| Desktop | <img src="${IMG}"> |`));
  assert.equal(m.url, ua);
  assert.equal(d.url, IMG);
});

test('drafts and the no-visual-evidence label pass', async () => {
  assert.deepEqual(
    (await judge({ body: '', files: UI, draft: true, labels: [] }, media('image/png'))).problems,
    [],
  );
  assert.deepEqual(
    (
      await judge({
        body: '',
        files: UI,
        draft: false,
        labels: ['no-visual-evidence'],
      })
    ).problems,
    [],
  );
});

test('a nested or unclosed comment hides what follows it', () => {
  const table = '## Visual evidence\n| 390 | / | https://x/a.png |';
  assert.equal(evidenceRows(`<!<!---->--\n${table}`).length, 0);
  assert.equal(evidenceRows(`<!-- open\n${table}`).length, 0);
  assert.equal(evidenceRows(`<!-- ok -->\n${table}`).length, 1);
});

test('viewports named in the header, shots in the row below, count (the #528 layout)', () => {
  const cols = (cells) => `## Visual evidence\n\n| 390 px | 1440 px |\n| --- | --- |\n${cells}\n`;
  const [m, d] = evidenceLinks(
    cols(`| <img src="${IMG}" width="300"> | <img src="${IMG}?d" width="600"> |`),
  );
  assert.equal(m.url, IMG);
  assert.equal(d.url, `${IMG}?d`);
  const [, none] = evidenceLinks(cols(`| ![m](${IMG}) | ./local.png |`));
  assert.equal(none.url, null);
});

test('a motion change needs a GIF or video in at least one row', async () => {
  const files = ['packages/ui/src/effects/celebrate.tsx'];
  const still = await judge(
    { body: body(BOTH), files, draft: false, labels: [] },
    media('image/png'),
  );
  assert.match(still.problems.join(), /GIF or video/);
  const GIF = 'https://example.test/flow.gif';
  const moving = await judge(
    {
      body: body(`| 390 | ![m](${GIF}) |\n| 1280 | ![d](${IMG}) |`),
      files,
      draft: false,
      labels: [],
    },
    media('image/gif'),
  );
  assert.deepEqual(moving.problems, []);
});

test('before a push, the reminder names both viewports, and stays quiet without a visual change', () => {
  assert.equal(reminder(['scripts/x.mjs', 'packages/ui/src/primitives/button.test.tsx']), null);
  const still = reminder(UI);
  assert.match(still, /button\.tsx/);
  assert.match(still, /390 px/);
  assert.match(still, /desktop row/);
  assert.doesNotMatch(still, /GIF/);
  assert.match(reminder(['packages/ui/src/effects/aurora.tsx']), /GIF or video/);
});

/** A repo with `file` on origin/main and one commit on top, and what --remind prints in it. */
function remindAfter(file, change, { originMain = true } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'remind-'));
  // A hook exports GIT_DIR and friends: without this, git would act on the real repository.
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')),
  );
  const git = (...args) =>
    execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.test', ...args], {
      cwd: dir,
      env,
    });
  const commit = () => {
    git('add', '-A');
    git('commit', '-qm', 'x', '--no-verify', '--no-gpg-sign');
  };
  try {
    git('init', '-q');
    mkdirSync(join(dir, dirname(file)), { recursive: true });
    writeFileSync(join(dir, file), 'export const x = 1;\n');
    commit();
    if (originMain) git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    change({ dir, git });
    commit();
    const script = fileURLToPath(new URL('./check-visual-evidence.mjs', import.meta.url));
    return execFileSync(process.execPath, [script, '--remind'], {
      cwd: dir,
      env,
      encoding: 'utf8',
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('--remind reads the diff against origin/main, a file renamed out of a visual path too', () => {
  const button = UI[0];
  const edit = ({ dir }) => writeFileSync(join(dir, button), 'export const x = 2;\n');
  const moveOut = ({ git }) => git('mv', button, 'button.tsx.bak');
  assert.match(remindAfter(button, edit), /1 visual file\(s\) changed, e\.g\. .*button\.tsx/);
  assert.equal(
    remindAfter('scripts/x.mjs', ({ git }) => git('mv', 'scripts/x.mjs', 'y.mjs')),
    '',
  );
  assert.equal(remindAfter(button, edit, { originMain: false }), '');
  assert.match(remindAfter(button, moveOut), /button\.tsx\./);
});
