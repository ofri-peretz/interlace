// The site build of `build (turbo)` in .github/workflows/ci.yml. A pull request builds the packages
// it changes and everything that depends on them; any other event builds all.
//
//   node scripts/build-affected.mjs        (a pull request needs its base commit: fetch-depth 2)
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

// Read by apps/registry/scripts from outside the packages registry depends on, so Turborepo does
// not see them. ci-test-jobs.test.mjs fails when those scripts read a path missing here.
export const REGISTRY_READS = [
  '.browserslistrc',
  '.changeset/',
  '.claude/skills/',
  'apps/storybook/src/stories/',
];

// What decides how every build runs, and belongs to no package.
const REBUILDS_ALL = [
  '.github/actions/',
  '.github/workflows/ci.yml',
  '.npmrc',
  '.nvmrc',
  'package-lock.json',
  'package.json',
  'scripts/build-affected.mjs',
  'tsconfig.base.json',
  'turbo.json',
];

const under = (paths, file) =>
  paths.some((p) => (p.endsWith('/') ? file.startsWith(p) : file === p));

/** The `turbo run build` filters for a pull request's changed files; none means every package. */
export const filters = (changed) => {
  if (changed.length === 0 || changed.some((file) => under(REBUILDS_ALL, file))) return [];
  const affected = ['--filter=...[HEAD^1]'];
  return changed.some((file) => under(REGISTRY_READS, file))
    ? [...affected, '--filter=registry']
    : affected;
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const changed =
    process.env.GITHUB_EVENT_NAME === 'pull_request'
      ? execFileSync('git', ['diff', '--name-only', '--no-renames', '-z', 'HEAD^1', 'HEAD'], {
          encoding: 'utf8',
        })
          .split('\0')
          .filter(Boolean)
      : [];
  execFileSync('npm', ['run', 'build', '--', ...filters(changed)], { stdio: 'inherit' });
}
