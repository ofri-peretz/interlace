// One shard of @interlace/ui's tests, for `test (ui N/2)` in .github/workflows/ci.yml. A pull
// request runs the tests that import a file it changes, plus every test that reads files itself:
// no import shows what those depend on. Any other event runs them all.
//
//   node scripts/ui-test-affected.mjs 1/2      (a pull request needs its base commit: fetch-depth 2)
import { execFileSync } from 'node:child_process';
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ui = join(root, 'packages/ui');

// What decides how every test runs.
const RUNS_ALL =
  /^(\.github\/(actions\/|workflows\/ci\.yml$)|\.npmrc$|\.nvmrc$|package(-lock)?\.json$|tsconfig\.base\.json$|turbo\.json$|scripts\/ui-|packages\/ui\/([^/]+\.(json|ts)|__tests__\/setup-[^/]+\.ts)$)/;
const READS_FILES =
  /['"](node:)?(fs|fs\/promises|child_process|module|worker_threads)['"]|import\.meta\.(glob|resolve)/;

/** Whether a pull request's changed files can reach every test; a deleted file has no importers left to find. */
export const needsAll = (changed, exists = (file) => existsSync(join(root, file))) =>
  changed.length === 0 ||
  changed.some((file) => RUNS_ALL.test(file) || (file.startsWith('packages/ui/') && !exists(file)));

export const readers = () =>
  readdirSync(join(ui, '__tests__'), { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.test\.tsx?$/.test(file))
    .map((file) => join('packages/ui/__tests__', file))
    .filter((file) => READS_FILES.test(readFileSync(join(root, file), 'utf8')));

/** The changed files' part of a coverage report; null when the pull request changes no covered file. */
export const trim = (report, changed) => {
  const kept = Object.entries(report).filter(([file]) => changed.includes(file));
  return kept.length > 0 ? Object.fromEntries(kept) : null;
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  // A shard covers part of the code: `test (lock + unit)` holds the 100% over both.
  const flags = [
    `--shard=${process.argv[2]}`,
    '--coverage.reporter=text-summary',
    '--coverage.reporter=json',
    ...['lines', 'statements', 'functions', 'branches'].map((k) => `--coverage.thresholds.${k}=0`),
  ];
  const changed =
    process.env.GITHUB_EVENT_NAME === 'pull_request'
      ? execFileSync('git', ['diff', '--name-only', '--no-renames', '-z', 'HEAD^1', 'HEAD'], {
          cwd: root,
          encoding: 'utf8',
        })
          .split('\0')
          .filter(Boolean)
      : [];
  if (needsAll(changed)) {
    console.log('Running every UI test.');
    execFileSync('npm', ['test', '--', '--filter=@interlace/ui', '--', ...flags], {
      cwd: root,
      stdio: 'inherit',
    });
  } else {
    const files = [...new Set([...changed, ...readers()])].map((file) => join(root, file));
    const measured = changed.some((file) => file.startsWith('packages/ui/src/'));
    console.log(`Running the UI tests that ${changed.length} changed files can reach.`);
    execFileSync(
      join(root, 'node_modules/.bin/vitest'),
      ['related', '--run', ...flags, ...(measured ? [] : ['--coverage.enabled=false']), ...files],
      { cwd: ui, stdio: 'inherit' },
    );
    // Nothing to hold over the two shards, so ci.yml skips the job that waits for them.
    if (!measured && process.env.GITHUB_OUTPUT)
      appendFileSync(process.env.GITHUB_OUTPUT, 'coverage=none\n');
    const path = join(ui, 'coverage/coverage-final.json');
    const report = measured ? JSON.parse(readFileSync(path, 'utf8')) : {};
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, JSON.stringify(trim(report, files)));
  }
}
