#!/usr/bin/env node
/**
 * Which stories a pull request can have changed, so its a11y matrix checks only those.
 *
 * Reads the module graph Storybook writes with `--stats-json` (`preview-stats.json`) and walks
 * each changed file up through its importers to the stories files that render it. The vite aliases
 * point `@interlace/ui` at `src/`; `packages/<pkg>/src/a/b.tsx` is also looked up as
 * `packages/<pkg>/dist/a/b.js` (tsc writes dist one file per source file) for what has no alias.
 *
 * Unsure means everything: a deleted or renamed script (an unchanged import of it may now resolve
 * to another file), a file the graph cannot place, or one that reaches something other
 * than a stories file (preview.ts, its CSS, decorators), runs the whole matrix. Only files that
 * cannot change a pixel are skipped (IGNORED below). main and the merge queue always run it all.
 *
 *   node visual/scope.mjs <storybook-static> <changed-files.txt>
 * writes <storybook-static>/visual-scope.json and prints the GitHub matrix, axe patterns and
 * axe shards for ci.yml.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** Shards a full run uses, per check; a delta run never takes more. */
export const FULL_SHARDS = { a11y: 8, axe: 12 };

/**
 * Stories files one delta shard takes: about 3 s of axe or matrix work each, which with the job's
 * own setup stays under 150 s.
 */
export const FILES_PER_SHARD = { a11y: 35, axe: 30 };

/** Changed paths that cannot move a pixel or an axe result. */
const IGNORED = [
  /\.md$/,
  /^docs\//,
  /^\.changeset\//,
  /(^|\/)__tests__\//,
  /\.test\.[cm]?[jt]sx?$/,
  /^apps\/(?!storybook\/)/,
  /^scripts\//,
  /^\.github\/(?!workflows\/(ci|visual-baselines)\.yml$)/,
  /^\.claude\//,
  /^apps\/storybook\/visual\/a11y-known\.json$/,
  /^(benchmarks|evals|\.sdlc)\//,
  /^lefthook\.yml$/,
  /^apps\/storybook\/vercel\.json$/,
];

const SCRIPT = /\.[cm]?[jt]sx?$/;
const STORY = /^\.\/src\/stories\/.*\.stories\.[jt]sx?$/;
const DOCS = /^\.\/src\/stories\/.*\.mdx$/;
const BASELINE = /^apps\/storybook\/visual\/baselines\/[^/]+\/(.+)\.png$/;

/**
 * The names the graph may give a repo path, none when it lives outside the graph's two trees. A
 * package source is in the graph as itself (the vite aliases) or as its built file in `dist/`.
 */
function graphNames(file) {
  if (file.startsWith('apps/storybook/src/')) return [`./${file.slice('apps/storybook/'.length)}`];
  const m = /^packages\/([^/]+)\/src\/(.+)\.[cm]?[jt]sx?$/.exec(file);
  return m ? [`./../../${file}`, `./../../packages/${m[1]}/dist/${m[2]}.js`] : [];
}

/**
 * @param {{ changed: string[], deleted?: string[],
 *   modules: {name: string, reasons?: {moduleName: string}[]}[],
 *   entries: {id: string, importPath: string}[] }} input
 * @returns {{ scope: 'all', reason: string } | { scope: 'delta', stories: string[] }}
 */
export function scope({ changed, deleted = [], modules, entries }) {
  const byName = new Map(modules.map((m) => [m.name, m]));
  const importPathOf = new Map(entries.map((e) => [e.id, e.importPath]));
  const stories = new Set();
  for (const file of changed) {
    if (IGNORED.some((re) => re.test(file))) continue;
    if (SCRIPT.test(file) && deleted.includes(file)) {
      return { scope: 'all', reason: `${file} was deleted or renamed` };
    }
    const shot = BASELINE.exec(file);
    if (shot) {
      const path = importPathOf.get(shot[1]);
      if (path) stories.add(path);
      continue; // a baseline whose story is gone is a deletion: nothing to shoot
    }
    const names = graphNames(file);
    if (!names.length) return { scope: 'all', reason: `${file} is outside the story graph` };
    const name = names.find((n) => byName.has(n));
    if (!name) {
      // A script or type file no story imports cannot change a story; anything else might.
      if (SCRIPT.test(file)) continue;
      return { scope: 'all', reason: `${file} is not in the story graph` };
    }
    const seen = new Set([name]);
    const queue = [name];
    while (queue.length) {
      const node = queue.shift();
      if (STORY.test(node)) {
        stories.add(node);
        continue;
      }
      if (DOCS.test(node)) continue; // a docs page is neither shot nor axed here
      for (const { moduleName } of byName.get(node)?.reasons ?? []) {
        if (seen.has(moduleName)) continue;
        seen.add(moduleName);
        if (!byName.has(moduleName)) {
          return { scope: 'all', reason: `${file} reaches ${moduleName}, which every story loads` };
        }
        queue.push(moduleName);
      }
    }
  }
  return { scope: 'delta', stories: [...stories].sort() };
}

/**
 * `1/n` … `n/n` for one check: a full run takes every shard, a delta run one per `perShard` stories
 * files it runs, at least one.
 */
function split(result, full, perShard) {
  const n =
    result.scope === 'all'
      ? full
      : Math.min(full, Math.max(1, Math.ceil(result.stories.length / perShard)));
  return Array.from({ length: n }, (_, i) => `${i + 1}/${n}`);
}

/**
 * The GitHub matrix for one scope. Pixels are not judged on a pull request: VRT runs nightly in
 * cq-vrt.yml.
 */
export function shards(result) {
  return split(result, FULL_SHARDS.a11y, FILES_PER_SHARD.a11y).map((shard) => ({
    check: 'a11y matrix',
    project: '--project=a11y',
    shard,
  }));
}

/** The shards of the story-by-story axe gate. */
export function axeShards(result) {
  return split(result, FULL_SHARDS.axe, FILES_PER_SHARD.axe);
}

/**
 * test-storybook's path patterns for the story-by-story axe gate: `all`, `none`, or one pattern
 * per stories file. ponytail: unescaped, a `.` that matches any character only widens the run.
 */
export function axeArgs(result) {
  if (result.scope === 'all') return 'all';
  return result.stories.length
    ? result.stories.map((p) => p.replace(/^\.\//, '')).join(' ')
    : 'none';
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [dir, changedFile] = process.argv.slice(2);
  const entries = Object.values(JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8')).entries);
  const primary = new Set(entries.filter((e) => e.type === 'story').map((e) => e.importPath));
  const changed = changedFile ? readFileSync(changedFile, 'utf8').split('\n').filter(Boolean) : [];
  // The diff's paths are from the repo root, and the checkout is the merged tree.
  const root = fileURLToPath(new URL('../../../', import.meta.url));
  const result = changedFile
    ? scope({
        changed,
        deleted: changed.filter((file) => !existsSync(join(root, file))),
        modules: JSON.parse(readFileSync(join(dir, 'preview-stats.json'), 'utf8')).modules,
        entries,
      })
    : { scope: 'all', reason: 'no diff given (main, merge queue)' };
  writeFileSync(join(dir, 'visual-scope.json'), `${JSON.stringify(result, null, 2)}\n`);
  const ran =
    result.scope === 'all'
      ? `full run: ${result.reason}`
      : `delta run: ${result.stories.length} of ${primary.size} stories files`;
  // stderr: ci.yml appends stdout to GITHUB_OUTPUT. The runner reads workflow commands from both.
  console.error(
    process.env.GITHUB_ACTIONS ? `::notice title=Storybook accessibility::${ran}` : ran,
  );
  console.log(`matrix=${JSON.stringify(shards(result))}`);
  console.log(`axe=${axeArgs(result)}`);
  console.log(`axe_shards=${JSON.stringify(axeShards(result))}`);
}
