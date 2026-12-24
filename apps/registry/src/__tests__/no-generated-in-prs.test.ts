import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterEach, describe, expect, it, vi } from 'vitest';

// @ts-expect-error plain .mjs shared with the CI gate
import { HAND_AUTHORED, isGenerated } from '../../scripts/lib/generated-paths.mjs';

/**
 * A feature PR commits sources only; the release commit carries the registry output. The CI
 * gate `packages and registry` runs check-no-generated-output.mjs. These tests
 * hold the gate: it fails a PR that touches generated output and passes one that does not, and
 * its idea of "generated" is the same set .gitattributes and the merge-lock test use.
 */

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = join(HERE, '../../../..');
const SCRIPT = join(REPO_ROOT, 'apps/registry/scripts/check-no-generated-output.mjs');

// ponytail: every test spawns git and node, so a loaded pre-push (all suites at once) took 148s
// against the old 30s. Generous budget, not a tuned one; share one seed repo per file if it still flakes.
const LOADED_MS = 300_000;
vi.setConfig({ hookTimeout: LOADED_MS });

const repos: string[] = [];
afterEach(() => {
  while (repos.length) rmSync(repos.pop()!, { recursive: true, force: true });
});

function repoWithBranch(files: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), 'nogen-'));
  repos.push(dir);
  const git = (...a: string[]) => execFileSync('git', a, { cwd: dir, encoding: 'utf8' });
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 't@t');
  git('config', 'user.name', 't');
  writeFileSync(join(dir, 'seed.txt'), 'seed');
  git('add', '-A');
  git('commit', '-qm', 'seed', '--no-verify');
  git('switch', '-qc', 'feature');
  for (const [path, body] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), body);
  }
  git('add', '-A');
  git('commit', '-qm', 'change', '--no-verify');
  return dir;
}

const run = (cwd: string) => spawnSync('node', [SCRIPT, 'main'], { cwd, encoding: 'utf8' });

describe('a feature PR carries sources only', { timeout: LOADED_MS }, () => {
  it('fails a diff that touches generated registry output, and names the files', () => {
    const dir = repoWithBranch({
      'packages/ui/src/x.tsx': 'source',
      'apps/registry/public/r/button.json': '{}',
      'apps/registry/public/llms.txt': 'x',
    });
    const result = run(dir);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('apps/registry/public/r/button.json');
    expect(result.stderr).toContain('apps/registry/public/llms.txt');
    expect(result.stderr).not.toContain('packages/ui/src/x.tsx');
  });

  it('passes a diff of sources and hand-authored public files', () => {
    const dir = repoWithBranch({
      'packages/ui/src/x.tsx': 'source',
      'apps/registry/public/favicon.svg': '<svg/>',
    });
    expect(run(dir).status).toBe(0);
  });

  it('treats every tracked generated file as generated, and hand-authored ones as not', () => {
    const tracked = execFileSync('git', ['ls-files', '--', 'apps/registry/public'], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
    })
      .split('\n')
      .filter(Boolean);
    for (const file of tracked) {
      expect(isGenerated(file), file).toBe(!HAND_AUTHORED.has(file));
    }
    expect(isGenerated('apps/registry/src/lib/registry.ts')).toBe(false);
  });
});

/** A repo on `branch` with `files` staged (not committed). */
function repoWithStaged(branch: string, files: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), 'nogen-staged-'));
  repos.push(dir);
  const git = (...a: string[]) => execFileSync('git', a, { cwd: dir, encoding: 'utf8' });
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 't@t');
  git('config', 'user.name', 't');
  writeFileSync(join(dir, 'seed.txt'), 'seed');
  git('add', '-A');
  git('commit', '-qm', 'seed', '--no-verify');
  git('switch', '-qc', branch);
  for (const [path, body] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), body);
  }
  git('add', '-A');
  return { dir, git };
}

const runStaged = (cwd: string) =>
  spawnSync('node', [SCRIPT, '--staged'], { cwd, encoding: 'utf8' });

describe(
  'a commit on a feature branch stages sources only (pre-commit)',
  { timeout: LOADED_MS },
  () => {
    it('fails a commit that stages generated registry output, and names the files', () => {
      const { dir } = repoWithStaged('feature', {
        'packages/ui/src/prose.tsx': 'source',
        'apps/registry/public/r/prose.json': '{}',
      });
      const result = runStaged(dir);
      expect(result.status).toBe(1);
      expect(result.stderr).toContain('apps/registry/public/r/prose.json');
      expect(result.stderr).not.toContain('packages/ui/src/prose.tsx');
      expect(result.stderr).toContain('git restore --staged apps/registry/public');
    });

    it('passes a commit of sources and hand-authored public files', () => {
      const { dir } = repoWithStaged('feature', {
        'packages/ui/src/prose.tsx': 'source',
        'apps/registry/public/favicon.svg': '<svg/>',
      });
      expect(runStaged(dir).status).toBe(0);
    });

    it('lets the release branch commit generated output', () => {
      const { dir } = repoWithStaged('changeset-release/main', {
        'apps/registry/public/r/prose.json': '{}',
      });
      expect(runStaged(dir).status).toBe(0);
    });

    it("lets a merge of main carry main's generated files, but not this branch's own", () => {
      const { dir, git } = repoWithStaged('feature', {
        'packages/ui/src/prose.tsx': 'source',
      });
      git('commit', '-qm', 'feature work', '--no-verify');
      git('switch', '-q', 'main');
      mkdirSync(join(dir, 'apps/registry/public/r'), { recursive: true });
      writeFileSync(join(dir, 'apps/registry/public/r/prose.json'), '{"v":2}');
      git('add', '-A');
      git('commit', '-qm', 'release', '--no-verify');
      git('switch', '-q', 'feature');
      git('merge', '--no-commit', '--no-ff', '-q', 'main');
      expect(runStaged(dir).status).toBe(0);

      writeFileSync(join(dir, 'apps/registry/public/r/prose.json'), '{"v":3}');
      git('add', '-A');
      const result = runStaged(dir);
      expect(result.status).toBe(1);
      expect(result.stderr).toContain('apps/registry/public/r/prose.json');
    });
  },
);
