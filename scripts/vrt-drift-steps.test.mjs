// node --test scripts/vrt-drift-steps.test.mjs
//
// Lock: the nightly visual check reports what it finds (#686). The Lost Pixel container creates
// `difference/` as root, so a cq-vrt.yml step that writes there fails and the drift issue says
// "found 0 problem(s)". This runs the steps' own shell against a read-only `difference/`, hands
// the upload path to the drift job as download-artifact would, and reads the issue body.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const workflow = readFileSync(new URL('../.github/workflows/cq-vrt.yml', import.meta.url), 'utf8');

/** A named step's `run: |` block, unindented. */
function shell(name) {
  const step = workflow.split(/^ {6}- /mu).find((s) => s.startsWith(`name: ${name}\n`));
  assert.ok(step, `cq-vrt.yml has no step named "${name}"`);
  const block = /^ {8}run: \|\n((?: {10}.*\n|\n)+)/mu.exec(step);
  assert.ok(block, `step "${name}" has no run block`);
  return block[1].replace(/^ {10}/gmu, '');
}

/** What the `vrt-drift-*` upload step uploads, for the dark mode. */
function uploadPath() {
  const [, p] = /name: vrt-drift-\$\{\{.*\n {10}path: (\S.*)\n/u.exec(workflow) ?? [];
  assert.ok(p, 'the vrt-drift upload step has one path');
  return p.replace('${{ matrix.mode }}', 'dark');
}

const SAME = 'a-same--default__[w320px]';
const CHANGED = 'primitives-command-palette--dark__[w375px]';
const FRESH = 'z-new--default__[w768px]';
const LAYOUT = `| dark | \`${CHANGED}\` | 375 | <div> runs 9px past the right edge |\n`;

/** Runs the shard's two report steps and the drift job over a fixture; returns what they left. */
function nightly({ shots = [], changed = [], fresh = [], layout = '' }) {
  const root = mkdtempSync(path.join(tmpdir(), 'vrt-drift-steps-'));
  const mode = path.join(root, 'apps/storybook/.lostpixel/dark');
  const difference = path.join(mode, 'difference');
  // As the runner does: the step's script in a file, run with `bash -e`. --norc: bash with a
  // socket for stdin reads ~/.bashrc.
  const run = (name, cwd) => {
    const script = path.join(root, 'step.sh');
    writeFileSync(script, shell(name));
    return spawnSync('bash', ['--norc', '-e', script], {
      cwd,
      encoding: 'utf8',
      env: {
        PATH: `${path.join(root, 'bin')}:${process.env.PATH}`,
        VRT_MODE: 'dark',
        VRT_SHARD: '2/6',
        RUN_URL: 'https://example.test/run',
        GITHUB_STEP_SUMMARY: path.join(root, 'summary.md'),
      },
    });
  };
  try {
    for (const dir of ['baseline', 'current', 'difference']) {
      mkdirSync(path.join(mode, dir), { recursive: true });
    }
    for (const s of shots) writeFileSync(path.join(mode, 'current', `${s}.png`), s);
    for (const s of shots.filter((x) => !fresh.includes(x))) {
      writeFileSync(path.join(mode, 'baseline', `${s}.png`), s);
    }
    for (const s of changed) writeFileSync(path.join(difference, `${s}.png`), `diff of ${s}`);
    if (layout) writeFileSync(path.join(mode, 'layout.md'), layout);
    chmodSync(difference, 0o555);

    const layoutCheck = run('Layout check', mode);
    const listDrift = run('List the drift', mode);

    const artifact = path.join(root, 'drift/vrt-drift-dark-2');
    const uploaded = path.join(root, uploadPath());
    if (existsSync(uploaded)) cpSync(uploaded, artifact, { recursive: true });
    const read = (f) => {
      const file = path.join(artifact, f);
      return existsSync(file) ? readFileSync(file, 'utf8') : null;
    };
    const files = {
      drift: read('drift.md'),
      layout: read('layout.md'),
      diff: read(`${CHANGED}.png`),
    };

    // `gh` is the one outside call: a no-op, so the step takes its "create the issue" path.
    mkdirSync(path.join(root, 'bin'));
    writeFileSync(path.join(root, 'bin/gh'), '#!/bin/sh\n', { mode: 0o755 });
    const drift = run('Open or update the vrt-drift issue', root);
    assert.equal(drift.status, 0, drift.stderr);
    return {
      layoutCheck,
      listDrift,
      files,
      body: readFileSync(path.join(root, 'body.md'), 'utf8'),
    };
  } finally {
    chmodSync(difference, 0o755);
    rmSync(root, { recursive: true, force: true });
  }
}

test('drift and layout rows reach the artifact and the issue when difference/ is read-only', () => {
  const r = nightly({
    shots: [SAME, CHANGED, FRESH],
    changed: [CHANGED],
    fresh: [FRESH],
    layout: LAYOUT,
  });

  assert.equal(r.listDrift.status, 0, r.listDrift.stderr);
  const rows = [
    `| dark | \`${CHANGED}\` | changed |`,
    `| dark | \`${FRESH}\` | no baseline |`,
    `| dark | \`${CHANGED}\` | layout @375px: <div> runs 9px past the right edge |`,
  ];
  assert.equal(r.files.drift, `${rows.join('\n')}\n`);
  assert.equal(r.files.layout, LAYOUT);
  assert.equal(r.files.diff, `diff of ${CHANGED}`, 'the diff image is in the artifact');

  // A broken layout still fails its step, on the check itself and not on a write.
  assert.equal(r.layoutCheck.status, 1);
  assert.equal(r.layoutCheck.stderr, '');

  assert.match(r.body, /found 3 problem\(s\)/u);
  for (const row of rows) assert.ok(r.body.includes(row), `the issue lists ${row}`);
  assert.doesNotMatch(r.body, /failed before shooting/u);
});

test('no shots: no report, so the issue says the run failed before shooting', () => {
  const r = nightly({});
  assert.equal(r.listDrift.status, 1);
  assert.equal(r.files.drift, null);
  assert.match(r.body, /found 0 problem\(s\)/u);
  assert.match(r.body, /failed before shooting/u);
});

test('shots without drift: an empty report is not "failed before shooting"', () => {
  const r = nightly({ shots: [SAME] });
  assert.equal(r.layoutCheck.status, 0, r.layoutCheck.stderr);
  assert.equal(r.listDrift.status, 0, r.listDrift.stderr);
  assert.equal(r.files.drift, '');
  assert.match(r.body, /found 0 problem\(s\)/u);
  assert.doesNotMatch(r.body, /failed before shooting/u);
});
