import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * A pull request shoots and axes only the stories its diff can reach
 * (visual/scope.mjs); anything the scope cannot place runs everything.
 * A wrong "delta" would let a regression through unshot, so each rule is
 * pinned here on a small graph shaped like Storybook's preview-stats.json.
 */
// A string path: scope.mjs is plain JS that CI runs with node, outside tsc's program.
const SCOPE = '../../visual/scope.mjs';
const { scope, shards, axeShards, axeArgs } = await import(SCOPE);

const STORIES = '/virtual:/@storybook/builder-vite/storybook-stories.js';
const modules = [
  { name: './src/stories/primitives/Button.stories.tsx', reasons: [{ moduleName: STORIES }] },
  { name: './src/stories/primitives/Badge.stories.tsx', reasons: [{ moduleName: STORIES }] },
  { name: './src/stories/Intro.mdx', reasons: [{ moduleName: STORIES }] },
  {
    name: './../../packages/ui/dist/primitives/button.js',
    reasons: [
      { moduleName: './src/stories/primitives/Button.stories.tsx' },
      { moduleName: './src/stories/Intro.mdx' },
    ],
  },
  {
    name: './../../packages/ui/dist/lib/cn.js',
    reasons: [
      { moduleName: './../../packages/ui/dist/primitives/button.js' },
      { moduleName: './src/stories/primitives/Badge.stories.tsx' },
    ],
  },
  { name: './.storybook/preview.css', reasons: [{ moduleName: './.storybook/preview.ts' }] },
  { name: './src/decorators.tsx', reasons: [{ moduleName: './.storybook/preview.ts' }] },
];
const entries = [
  { id: 'primitives-badge--default', importPath: './src/stories/primitives/Badge.stories.tsx' },
];
const run = (...changed: string[]) => scope({ changed, modules, entries });

describe('visual scope on a pull request', () => {
  it('a component shoots the stories that import it, and no others', () => {
    expect(run('packages/ui/src/primitives/button.tsx')).toEqual({
      scope: 'delta',
      stories: ['./src/stories/primitives/Button.stories.tsx'],
    });
  });

  // .storybook's vite aliases point `@interlace/ui` at src, so a build's graph names src files.
  it('a graph that names the ui sources reaches their stories too', () => {
    const fromSource = modules.map((m) =>
      JSON.parse(
        JSON.stringify(m).replaceAll('/dist/', '/src/').replaceAll('button.js', 'button.tsx'),
      ),
    );
    expect(
      scope({ changed: ['packages/ui/src/primitives/button.tsx'], modules: fromSource, entries }),
    ).toEqual({
      scope: 'delta',
      stories: ['./src/stories/primitives/Button.stories.tsx'],
    });
  });

  it('a shared helper shoots every story it reaches', () => {
    expect(run('packages/ui/src/lib/cn.ts').stories).toEqual([
      './src/stories/primitives/Badge.stories.tsx',
      './src/stories/primitives/Button.stories.tsx',
    ]);
  });

  it('a changed baseline shoots its own story', () => {
    expect(run('apps/storybook/visual/baselines/dark/primitives-badge--default.png')).toEqual({
      scope: 'delta',
      stories: ['./src/stories/primitives/Badge.stories.tsx'],
    });
  });

  it('docs, tests and other apps shoot nothing', () => {
    expect(
      run('README.md', 'docs/x.md', 'packages/ui/__tests__/a.test.ts', 'apps/docs/page.tsx'),
    ).toEqual({
      scope: 'delta',
      stories: [],
    });
  });

  it.each([
    'benchmarks/typescript/bench.json',
    'evals/cases.yml',
    '.sdlc/intents/x/intent.yaml',
    'lefthook.yml',
    'apps/storybook/vercel.json',
  ])('%s reaches no story', (file) => {
    expect(run(file)).toEqual({ scope: 'delta', stories: [] });
  });

  it.each([
    ['preview CSS every story loads', 'apps/storybook/.storybook/preview.css'],
    ['a decorator preview.ts imports', 'apps/storybook/src/decorators.tsx'],
    ['the lockfile', 'package-lock.json'],
    ['a stylesheet the graph does not hold', 'packages/ui/src/styles/tokens.css'],
    ['the CI workflow', '.github/workflows/ci.yml'],
  ])('%s runs everything', (_, file) => {
    expect(run(file).scope).toBe('all');
  });

  const names = (list: { shard: string }[]) => list.map((s) => s.shard);
  const of = (n: number) => Array.from({ length: n }, (_, i) => `${i + 1}/${n}`);
  const delta = (n: number) => ({
    scope: 'delta',
    stories: Array.from({ length: n }, (_, i) => `s${i}`),
  });

  it('a full run keeps every shard; a small delta runs one; no pixel shard runs on a pull request', () => {
    const full = shards({ scope: 'all', reason: '' }, 200);
    expect(names(full)).toEqual(of(8));
    expect(full.every((s: { check: string }) => s.check === 'a11y matrix')).toBe(true);
    expect(full.every((s: { project: string }) => s.project === '--project=a11y')).toBe(true);
    expect(names(shards(delta(1), 200))).toEqual(of(1));
    expect(axeShards({ scope: 'all', reason: '' }, 200)).toEqual(of(12));
    expect(axeShards(delta(1), 200)).toEqual(of(1));
  });

  it('a delta never has more shards than changed stories files, nor than a full run', () => {
    for (let n = 1; n <= 200; n++) {
      for (const [count, full] of [
        [shards(delta(n), 200).length, 8],
        [axeShards(delta(n), 200).length, 12],
      ]) {
        expect(count).toBeGreaterThanOrEqual(1);
        expect(count).toBeLessThanOrEqual(Math.min(n, full));
      }
    }
    expect(axeShards(delta(100), 200)).toEqual(of(6));
    expect(axeShards(delta(200), 200)).toEqual(of(12));
  });

  it('the CLI prints only outputs on stdout, and says on the pull request what ran', () => {
    const dir = mkdtempSync(join(tmpdir(), 'scope-'));
    try {
      const entry = { id: 'a--b', type: 'story', importPath: './src/stories/A.stories.tsx' };
      writeFileSync(join(dir, 'index.json'), JSON.stringify({ entries: { 'a--b': entry } }));
      const cli = spawnSync('node', [join(__dirname, '../../visual/scope.mjs'), dir], {
        encoding: 'utf8',
        env: { ...process.env, GITHUB_ACTIONS: 'true' },
      });
      expect(cli.status).toBe(0);
      const lines = cli.stdout.trim().split('\n');
      expect(lines.map((l) => l.split('=')[0])).toEqual(['matrix', 'axe', 'axe_shards']);
      expect(JSON.parse(lines[2].slice('axe_shards='.length))).toEqual(of(12));
      expect(cli.stderr).toContain(
        '::notice title=Storybook accessibility::full run: no diff given',
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('the story-by-story axe gate gets the same files as test-storybook patterns', () => {
    expect(axeArgs({ scope: 'all', reason: '' })).toBe('all');
    expect(axeArgs({ scope: 'delta', stories: [] })).toBe('none');
    expect(axeArgs({ scope: 'delta', stories: ['./src/stories/A.stories.tsx'] })).toBe(
      'src/stories/A.stories.tsx',
    );
  });
});
