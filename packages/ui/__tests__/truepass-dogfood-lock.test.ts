// @vitest-environment node
/**
 * truepass dogfood lock.
 *
 * WHY THIS LOCK EXISTS
 * --------------------
 * truepass keeps a green suite honest: a focused test, a skip with no reason,
 * a fixed sleep or a retry fails lint, and `truepass diff` fails a push that
 * moves an assertion to a weaker matcher or rewrites a snapshot without saying
 * why. That only holds while it is wired:
 *
 *   1. the root .oxlintrc.json turns every truepass rule on, at error, for
 *      every workspace's test files, and oxlint itself fails a focused test
 *      (asked of oxlint on a probe file, not only of the JSON);
 *   2. each workspace lints with that config and nothing that downgrades it;
 *      pre-existing findings are inline `oxlint-disable-next-line` comments
 *      that name their rule, not a suppressions file;
 *   3. pre-push runs `truepass diff` against origin/main, through the hookset
 *      preset's test-integrity station (`hook:test-integrity`);
 *   4. `truepass` is a root devDependency on the 1.x line.
 *
 * Each assertion below goes red if one of those is unwired.
 */

import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

const ROOT = resolve(__dirname, '../../..');
const read = (file: string): string => readFileSync(join(ROOT, file), 'utf8');

const WORKSPACES = [
  'apps/landing',
  'apps/registry',
  'apps/storybook',
  'packages/cli',
  'packages/ui',
] as const;

const RULES = [
  'truepass/no-fixed-sleep',
  'truepass/no-focused-test',
  'truepass/no-test-retry',
  'truepass/no-unexplained-skip',
] as const;

type Override = { files: string[]; rules?: Record<string, unknown>; jsPlugins?: { name: string }[] };

describe('truepass is dogfooded', () => {
  const config = JSON.parse(read('.oxlintrc.json')) as { overrides: Override[] };
  const testOverride = config.overrides.find((o) => o.jsPlugins?.some((p) => p.name === 'truepass'));

  it('.oxlintrc.json runs every truepass rule at error on *.test.*, *.spec.* and __tests__ files', () => {
    expect(testOverride, 'no override loads the truepass jsPlugin').toBeDefined();
    const globs = testOverride!.files.join(' ');
    for (const shape of ['*.{test,spec}.', '__tests__/']) expect(globs).toContain(shape);
    for (const rule of RULES) expect(testOverride!.rules?.[rule], rule).toBe('error');
  });

  it('oxlint fails a focused test in a workspace test file', () => {
    const probe = join(ROOT, 'packages/ui/__tests__', `truepass-probe-${process.pid}.test.ts`);
    writeFileSync(probe, "import { it } from 'vitest';\nit.only('probe', () => {});\n");
    try {
      let out = '';
      try {
        execFileSync(join(ROOT, 'node_modules/.bin/oxlint'), ['-c', join(ROOT, '.oxlintrc.json'), probe], { cwd: ROOT, encoding: 'utf8' });
      } catch (error) {
        out = String((error as { stdout?: string }).stdout);
      }
      expect(out).toContain('truepass(no-focused-test)');
    } finally {
      rmSync(probe, { force: true });
    }
  }, 60_000);

  it('each workspace lints with the root config and no downgrade', () => {
    for (const workspace of WORKSPACES) {
      const pkg = JSON.parse(read(`${workspace}/package.json`)) as { scripts: Record<string, string> };
      expect(pkg.scripts['lint:oxlint'], `${workspace} lint:oxlint`).toBe('oxlint -c ../../.oxlintrc.json .');
      expect(pkg.scripts['lint'], `${workspace} lint`).toBe('npm run lint:oxlint');
    }
  });

  it('pre-push runs truepass diff against origin/main, as the hookset test-integrity station', () => {
    // The pinned hookset pre-push preset runs `npm run --if-present hook:test-integrity`;
    // the script is what makes that station do something.
    expect(read('lefthook.yml')).toContain('packages/hookset/presets/lefthook/pre-push.yml');
    const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string> };
    expect(pkg.scripts['hook:test-integrity']).toBe('truepass diff --base origin/main');
  });

  it('truepass is a root devDependency on the 1.x line', () => {
    const pkg = JSON.parse(read('package.json')) as { devDependencies: Record<string, string> };
    expect(pkg.devDependencies['truepass']).toMatch(/^\^1\./);
  });
});
