#!/usr/bin/env node
/**
 * Which stories a pull request, or its merge to main, can have changed, so the a11y checks run only those.
 *
 * Reads the module graph Storybook writes with `--stats-json` (`preview-stats.json`) and walks
 * each changed file up through its importers to the stories files that render it. The vite aliases
 * point `@interlace/ui` at `src/`; `packages/<pkg>/src/a/b.tsx` is also looked up as
 * `packages/<pkg>/dist/a/b.js` (tsc writes dist one file per source file) for what has no alias.
 *
 * Unsure means everything: a deleted or renamed script (an unchanged import of it may now resolve
 * to another file), a file the graph cannot place, or one that reaches something other
 * than a stories file (preview.ts, its CSS, decorators), runs the whole matrix. Only files that
 * cannot change a pixel are skipped (IGNORED below). ci-nightly.yml and the merge queue run it all.
 *
 *   node visual/scope.mjs <storybook-static> <changed-files.txt>
 * writes <storybook-static>/visual-scope.json and prints the GitHub matrix, axe patterns and
 * axe shards for ci.yml.
 */
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/**
 * Shards a full run uses, per check; a delta run never takes more. Runners are shared by every
 * repository, so this is the fewest that keeps the slowest job under 150 s, not the most.
 */
export const FULL_SHARDS = { a11y: 5, axe: 8 };

/**
 * Stories files one delta shard takes: about 1.4 s of matrix work or 3 s of axe work each, which
 * with the job's own setup stays under 150 s.
 */
export const FILES_PER_SHARD = { a11y: 60, axe: 30 };

/** Changed paths that cannot move a pixel or an axe result. */
const IGNORED = [
  /\.md$/,
  /^docs\//,
  /^\.changeset\//,
  /(^|\/)__tests__\//,
  /\.test\.[cm]?[jt]sx?$/,
  /^apps\/(?!storybook\/)/,
  /^scripts\//,
  // Not the actions: the a11y jobs install through ./.github/actions/install.
  /^\.github\/(?!(actions\/|workflows\/(ci|visual-baselines)\.yml$))/,
  /^\.claude\//,
  /^apps\/storybook\/visual\/a11y-known\.json$/,
  /^(benchmarks|evals|\.sdlc)\//,
  /^lefthook\.yml$/,
  /^apps\/storybook\/vercel\.json$/,
  // Only the nightly pixel run (cq-vrt.yml) reads these.
  /^apps\/storybook\/(lostpixel\.config\.ts|scripts\/vrt\.sh)$/,
];

/** The `jobs:` of a workflow, each job's text under its name, and the text before them. */
function workflowJobs(text) {
  const [head, body = ''] = text.split(/^jobs:[ \t]*$/m);
  const jobs = new Map();
  for (const block of body.split(/\n(?= {2}[\w-]+:[ \t]*\n)/)) {
    const name = /^ {2}([\w-]+):/m.exec(block)?.[1];
    if (name) jobs.set(name, block.trimEnd());
  }
  return { head, jobs };
}

/**
 * Files that hold more than the a11y checks read: each gives the part that can reach them, so a
 * change elsewhere in the file runs nothing for it. null means it cannot tell.
 */
const PARTS = {
  // The workflow's own settings, the storybook jobs, and the jobs those wait for.
  '.github/workflows/ci.yml': (text) => {
    // An anchor defined in another job can change what a storybook job's alias means.
    if (/(^[ \t]*|[:\-,[{][ \t]+)[&*][A-Za-z_]/m.test(text)) return null;
    // A top-level key written after `jobs:` would be read as part of the last job.
    if (/^[^\s#]/m.test(text.split(/^jobs:[ \t]*$/m)[1] ?? '')) return null;
    const { head, jobs } = workflowJobs(text);
    const wanted = [...jobs.keys()].filter((name) => name.startsWith('storybook'));
    if (!wanted.length) return null;
    for (const name of wanted) {
      const needs = /^ {4}needs:(.*(?:\n {6,}.*)*)/m.exec(jobs.get(name))?.[1] ?? '';
      for (const other of needs.match(/[\w-]+/g) ?? []) {
        if (jobs.has(other) && !wanted.includes(other)) wanted.push(other);
      }
    }
    return JSON.stringify([head, wanted.sort().map((name) => jobs.get(name))]);
  },
  // Everything but the scripts an a11y job never calls: npm's install hooks do run there.
  'package.json': (text) => {
    const { scripts = {}, ...rest } = JSON.parse(text);
    const hooks = ['preinstall', 'install', 'postinstall', 'prepare'].map((h) => scripts[h]);
    return JSON.stringify([rest, hooks]);
  },
};

/** True only when both versions were read and the part that reaches the checks is the same. */
function unreached(file, versions) {
  const part = PARTS[file];
  if (!part || !versions) return false;
  try {
    const [before, after] = versions.map(part);
    return before !== null && before === after;
  } catch {
    return false;
  }
}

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
 *   read?: (file: string) => [string, string] | undefined,
 *   modules: {name: string, reasons?: {moduleName: string}[]}[],
 *   entries: {id: string, importPath: string}[] }} input
 * @returns {{ scope: 'all', reason: string } |
 *   { scope: 'delta', stories: string[], unreached?: string[] }}
 */
export function scope({ changed, deleted = [], modules, entries, read }) {
  const byName = new Map(modules.map((m) => [m.name, m]));
  const importPathOf = new Map(entries.map((e) => [e.id, e.importPath]));
  const stories = new Set();
  const skipped = [];
  for (const file of changed) {
    if (IGNORED.some((re) => re.test(file))) continue;
    if (unreached(file, read?.(file))) {
      skipped.push(file);
      continue;
    }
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
  return {
    scope: 'delta',
    stories: [...stories].sort(),
    ...(skipped.length && { unreached: skipped }),
  };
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

/** What ci.yml runs. Exported so its tests need no new process, which a busy machine can stall. */
export function main(dir, changedFile) {
  const entries = Object.values(JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8')).entries);
  const primary = new Set(entries.filter((e) => e.type === 'story').map((e) => e.importPath));
  const changed = changedFile ? readFileSync(changedFile, 'utf8').split('\n').filter(Boolean) : [];
  // The diff's paths are from the repo root, and the checkout is the merged tree.
  const root = fileURLToPath(new URL('../../../', import.meta.url));
  // The merged tree's first parent is the base branch; storybook (build) fetches both.
  const read = (file) => {
    if (!PARTS[file]) return undefined;
    try {
      const show = (rev) =>
        execFileSync('git', ['-C', root, 'show', `${rev}:${file}`], { encoding: 'utf8' });
      return [show('HEAD^1'), show('HEAD')];
    } catch {
      return undefined;
    }
  };
  const result = changedFile
    ? scope({
        read,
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
  if (process.env.GITHUB_STEP_SUMMARY) {
    const none = axeArgs(result) === 'none';
    const lines = [
      '## Storybook accessibility',
      '',
      ran,
      `Jobs: ${none ? 0 : axeShards(result).length} story-by-story axe, ${none ? 0 : shards(result).length} other reading conditions.`,
      ...(result.unreached ?? []).map(
        (file) => `Not run for \`${file}\`: nothing the storybook jobs read changed in it.`,
      ),
    ];
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${lines.join('\n')}\n`);
  }
  console.log(`matrix=${JSON.stringify(shards(result))}`);
  console.log(`axe=${axeArgs(result)}`);
  console.log(`axe_shards=${JSON.stringify(axeShards(result))}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main(...process.argv.slice(2));
