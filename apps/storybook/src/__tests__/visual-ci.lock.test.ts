import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Two promises the workflows keep, read from their text:
 *
 * 1. Only the jobs that compare screenshots download the baseline PNGs
 *    (54 MB). Every other checkout is a partial, sparse clone without them.
 * 2. A pull request's a11y matrix job runs in delta mode: its shards come
 *    from storybook (build)'s scope, and the specs read it.
 * 3. No pull request check compares pixels: VRT runs nightly in cq-vrt.yml.
 */
const repo = join(__dirname, '..', '..', '..', '..');
const workflows = join(repo, '.github', 'workflows');

/** Jobs that read the baselines: they keep the full checkout. */
const READS_BASELINES = new Set([
  'visual-baselines.yml#*', // writes and commits them
  'release.yml#*', // commits; a sparse tree must not reach a release commit
]);

type Checkout = { where: string; block: string };

function checkouts(file: string): Checkout[] {
  const lines = readFileSync(join(workflows, file), 'utf8').split('\n');
  const out: Checkout[] = [];
  let job = '';
  lines.forEach((line, i) => {
    const j = /^ {2}([\w-]+):\s*$/.exec(line);
    if (j) job = j[1];
    const m = /^(\s*)(- )?uses: actions\/checkout@/.exec(line);
    if (!m) return;
    const indent = m[1].length + (m[2] ? 2 : 0);
    const body: string[] = [];
    for (const next of lines.slice(i + 1)) {
      const lead = next.length - next.trimStart().length;
      if (next.trim() && (lead < indent || (lead === indent && next.trimStart().startsWith('- '))))
        break;
      body.push(next);
    }
    out.push({ where: `${file}#${job}`, block: body.join('\n') });
  });
  return out;
}

const all = readdirSync(workflows)
  .filter((f) => f.endsWith('.yml'))
  .flatMap(checkouts);
const keepsBaselines = (where: string) =>
  READS_BASELINES.has(where) || READS_BASELINES.has(`${where.split('#')[0]}#*`);
const SPARSE = [
  'filter: blob:none',
  '!/apps/storybook/visual/baselines/',
  '!/apps/storybook/visual/*-snapshots/',
  'sparse-checkout-cone-mode: false',
];

describe('baseline PNGs reach only the jobs that read them', () => {
  it('every other checkout is sparse and leaves them out', () => {
    const full = all
      .filter((c) => !keepsBaselines(c.where))
      .filter((c) => !SPARSE.every((s) => c.block.includes(s)))
      .map((c) => c.where);
    expect(full).toEqual([]);
  });

  it('no pull request job compares screenshots', () => {
    const ci = readFileSync(join(workflows, 'ci.yml'), 'utf8');
    expect(ci).not.toMatch(/--project=matrix|--project=chromium|name: storybook \(visual\)/);
    expect(readFileSync(join(workflows, 'cq-vrt.yml'), 'utf8')).not.toMatch(/^\s+pull_request/m);
  });
});

describe('a pull request runs the a11y checks in delta mode', () => {
  const ci = readFileSync(join(workflows, 'ci.yml'), 'utf8');
  const job = (name: string) =>
    ci.split(/\n {2}(?=[\w-]+:\s*\n)/).find((j) => j.startsWith(`${name}:`)) ?? '';

  it('storybook (build) scopes a pull request by its diff', () => {
    const build = job('storybook-build');
    expect(build).toContain('--stats-json');
    expect(build).toContain('fetch-depth: 2');
    expect(build).toMatch(/node visual\/scope\.mjs storybook-static "\$RUNNER_TEMP\/changed\.txt"/);
  });

  it('a merge to main compares with the last green main run, and only those two events are scoped', () => {
    const build = job('storybook-build');
    expect(build).toMatch(/= pull_request \]; then\n +base=HEAD\^1\n/);
    expect(build).toMatch(
      /elif \[ "\$EVENT" = push \]; then[^]*branch=main&event=push&status=success/,
    );
    expect(build).toMatch(
      /if \[ -n "\$base" \]; then\n +git diff --no-renames --name-only "\$base" HEAD/,
    );
  });

  it('the shards come from that scope, and the specs read it', () => {
    const visual = job('storybook-a11y-matrix');
    expect(visual).toContain('include: ${{ fromJSON(needs.storybook-build.outputs.matrix) }}');
    expect(visual).toContain('INTERLACE_VISUAL_SCOPE: storybook-static/visual-scope.json');
    const docker = readFileSync(join(repo, 'apps/storybook/scripts/visual-docker.sh'), 'utf8');
    expect(docker).toContain('-e INTERLACE_VISUAL_SCOPE=');
    const matrix = readFileSync(join(repo, 'apps/storybook/visual/matrix.ts'), 'utf8');
    expect(matrix).toContain('process.env.INTERLACE_VISUAL_SCOPE');
  });

  it('the matrix is skipped when the diff reaches no story', () => {
    expect(job('storybook-a11y-matrix')).toContain(
      "\n    if: needs.storybook-build.outputs.axe != 'none'\n",
    );
  });

  it('storybook (build) does not wait for the library build', () => {
    const build = job('storybook-build');
    expect(build).toContain(
      'run: npm run build-storybook --workspace=@interlace/storybook -- --stats-json\n',
    );
    expect(build).not.toMatch(/run: [^\n]*turbo/);
  });

  it("a background server never holds its step's output", () => {
    const servers = job('storybook-a11y-shard')
      .split('\n')
      .filter((l) => l.includes('npx http-server '));
    expect(servers).toHaveLength(1);
    for (const line of servers) expect(line).toContain('> /dev/null 2>&1 &');
  });

  it('the story-by-story axe gate takes the same scope', () => {
    expect(job('storybook-a11y-shard')).toContain('needs.storybook-build.outputs.axe');
  });

  it('the axe gate runs as the shards storybook (build) chose', () => {
    expect(job('storybook-build')).toContain('axe_shards: ${{ steps.scope.outputs.axe_shards }}');
    const shard = job('storybook-a11y-shard');
    expect(shard).toContain('name: storybook (a11y ${{ matrix.shard }})');
    expect(shard).toContain('needs: storybook-build');
    expect(shard).toContain("if: needs.storybook-build.outputs.axe != 'none'");
    expect(shard).toContain('fail-fast: false');
    expect(shard).toContain('shard: ${{ fromJSON(needs.storybook-build.outputs.axe_shards) }}');
    expect(shard).toMatch(/run: npx playwright install --only-shell chromium\n/);
    expect(shard).not.toMatch(/run: [^\n]*--with-deps/);
    expect(shard).not.toMatch(/^\s+continue-on-error:/m);
  });

  it('both axe runs take their shard and stories, and no story is read as a tag', () => {
    const shard = job('storybook-a11y-shard');
    const commands = shard
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.includes('npx test-storybook '));
    const run = (workers: number) =>
      `npx test-storybook --config-dir .storybook --url http://localhost:6006 --shard="$SHARD" --maxWorkers=${workers} $STORIES`;
    expect(commands).toEqual([
      // --includeTags takes every argument after it as a tag, so it comes last.
      `SB_REDUCED_MOTION=1 ${run(3)} --includeTags play-fn > "$RUNNER_TEMP/reduced-motion.log" 2>&1 &`,
      `${run(6)} || { failed=1; echo "::error::axe or a play test failed"; }`,
    ]);
    expect(shard).toContain(
      "STORIES: ${{ needs.storybook-build.outputs.axe != 'all' && needs.storybook-build.outputs.axe || '' }}",
    );
    expect(shard).toContain('SHARD: ${{ matrix.shard }}');
  });

  it('a failure in either side-by-side axe run fails the shard', () => {
    const lines = job('storybook-a11y-shard')
      .split('\n')
      .map((l) => l.trim());
    // The background run's exit code reaches the step only through `wait` on its own pid.
    expect(lines[lines.findIndex((l) => l.startsWith('SB_REDUCED_MOTION=1 ')) + 1]).toBe(
      'reduced=$!',
    );
    expect(lines).toContain(
      'wait "$reduced" || { failed=1; echo "::error::a play test failed under reduced motion"; }',
    );
    expect(lines).toContain('exit "$failed"');
  });

  it('storybook (a11y) collects the shards, whatever became of them', () => {
    const gate = job('storybook-a11y');
    expect(gate).toContain('name: storybook (a11y)\n');
    expect(gate).toContain('needs: [storybook-build, storybook-a11y-shard, storybook-a11y-matrix]');
    expect(gate).toContain('if: always()');
    expect(gate).toContain('BUILD: ${{ needs.storybook-build.result }}');
    expect(gate).toContain('AXE: ${{ needs.storybook-build.outputs.axe }}');
    expect(gate).toContain('SHARDS: ${{ needs.storybook-a11y-shard.result }}');
    expect(gate).toContain('MATRIX: ${{ needs.storybook-a11y-matrix.result }}');
    expect(gate).not.toMatch(/^\s+continue-on-error:/m);
    expect(gate.match(/^ {6}- /gm)).toHaveLength(1);
  });

  it.each([
    ['success', 'all', 'success', 'success', 0],
    ['success', 'src/stories/A.stories.tsx', 'success', 'success', 0],
    ['success', 'none', 'skipped', 'skipped', 0],
    ['success', 'all', 'failure', 'success', 1],
    ['success', 'all', 'cancelled', 'success', 1],
    ['success', 'all', 'skipped', 'success', 1],
    ['success', 'all', 'success', 'failure', 1],
    ['success', 'all', 'success', 'cancelled', 1],
    ['success', 'all', 'success', 'skipped', 1],
    ['success', 'none', 'failure', 'skipped', 1],
    ['success', 'none', 'skipped', 'failure', 1],
    ['success', 'none', 'cancelled', 'skipped', 1],
    ['failure', '', 'skipped', 'skipped', 1],
    ['failure', 'none', 'skipped', 'skipped', 1],
    ['cancelled', 'none', 'skipped', 'skipped', 1],
  ])(
    'storybook (a11y): build %s, axe %s, shards %s, matrix %s exits %i',
    (BUILD, AXE, SHARDS, MATRIX, status) => {
      const gate = job('storybook-a11y');
      // Only the gate's script is run here, never a step that starts a server.
      expect(gate).toContain('SHARDS: ');
      const script = /run: \|\n((?: {10}.*\n?)+)/.exec(gate)?.[1];
      expect(script).toBeDefined();
      // -e -o pipefail is how GitHub runs a `shell: bash` step.
      // --norc: bash with a socket for stdin reads ~/.bashrc.
      const run = spawnSync('bash', ['--norc', '-eo', 'pipefail', '-c', script as string], {
        env: { PATH: process.env.PATH, BUILD, AXE, SHARDS, MATRIX },
      });
      expect(run.status).toBe(status);
    },
  );
});

// A pull request and its merge to main run only the stories the diff reaches, so this run is the
// one that covers every story.
describe('every story runs nightly, and a red night is heard', () => {
  const read = (file: string) => readFileSync(join(workflows, file), 'utf8');

  it('ci-nightly calls ci.yml on a schedule, copying none of its jobs', () => {
    const nightly = read('ci-nightly.yml');
    expect(nightly).toMatch(/^ {2}schedule:\n {4}- cron: /m);
    expect(nightly).toContain('uses: ./.github/workflows/ci.yml\n');
    expect(nightly).toMatch(/^permissions:\n {2}contents: read\n\n/m);
    expect(nightly).not.toMatch(/steps:|runs-on:|secrets|\bpush:/);
    expect(read('ci.yml')).toMatch(/^ {2}workflow_call:/m);
  });

  it("no push or manual run shares the scheduled run's concurrency group", () => {
    expect(read('ci.yml')).toMatch(/group: ci-.*github\.workflow.*github\.event_name/);
  });

  it('a failure, timeout or cancellation opens an issue', () => {
    expect(read('scheduled-failure-report.yml')).toMatch(/^ {6}- ci-nightly$/m);
  });
});

describe('the storybook jobs repeat no install and no download', () => {
  const ci = readFileSync(join(workflows, 'ci.yml'), 'utf8');
  const job = (name: string) =>
    ci.split(/\n {2}(?=[\w-]+:\s*\n)/).find((j) => j.startsWith(`${name}:`)) ?? '';

  it.each(['storybook-build', 'storybook-a11y-shard'])(
    '%s restores the installed tree instead of running npm ci',
    (name) => {
      expect(job(name)).toContain('uses: ./.github/actions/install\n');
      expect(job(name)).not.toContain('npm ci');
    },
  );

  // The cache is keyed by runner image: the build saves it for the shards that wait on it.
  it("storybook (build) runs on the shards' image", () => {
    for (const name of ['storybook-build', 'storybook-a11y-shard', 'storybook-a11y-matrix'])
      expect(job(name)).toContain('runs-on: ubuntu-24.04\n');
  });

  it("a matrix shard takes four packages from the build, and the image's fonts", () => {
    const matrix = job('storybook-a11y-matrix');
    for (const name of ['@playwright/test', 'playwright', 'playwright-core', 'axe-core'])
      expect(job('storybook-build')).toContain(`            node_modules/${name}\n`);
    expect(matrix).toContain('name: visual-tools\n');
    expect(matrix).not.toContain('actions/install\n');
    // Without them text ran up to 32px too wide (#742).
    for (const font of ['liberation', 'noto-color-emoji', 'freefont-ttf', 'wqy-zenhei', 'unifont'])
      expect(matrix).toContain(`fonts-${font}`);
    // The runner's own DejaVu is wider than any of them, and it wins as the default.
    expect(matrix).toContain(
      '<rejectfont><glob>/usr/share/fonts/truetype/dejavu/*</glob></rejectfont>',
    );
    expect(matrix.indexOf('apt-install@')).toBeLessThan(matrix.indexOf('cli.js test'));
    const config = readFileSync(join(repo, 'apps/storybook/playwright.config.ts'), 'utf8');
    expect(config).toContain("command: 'node visual/serve.mjs storybook-static 6007'");
  });

  it("the matrix specs switch off the addon's own axe scan, which would repeat theirs", () => {
    const matrix = readFileSync(join(repo, 'apps/storybook/visual/matrix.ts'), 'utf8');
    expect(matrix).toContain(';a11y.manual:!true`');
  });
});

// Wall time on a pull request is mostly waiting for a runner from the shared pool, not job time.
describe('no run waits in the runner queue for nothing', () => {
  const ci = readFileSync(join(workflows, 'ci.yml'), 'utf8');

  it('no job waits for a separate install job (each job restores its own cache)', () => {
    expect(ci).not.toMatch(/^ {2}install:\s*$/m);
    expect(ci).not.toMatch(/needs: \[?install/);
  });

  it('a newer push to main cancels the older run in ci and codeql', () => {
    for (const file of ['ci.yml', 'codeql.yml']) {
      const text = readFileSync(join(workflows, file), 'utf8');
      expect(text, file).toMatch(/group: .*github\.head_ref \|\| github\.ref \}\}/);
      expect(text, file).not.toMatch(/group: .*github\.run_id/);
    }
  });

  it("closing a pull request cancels its own ci run, by joining that run's group", () => {
    const stop = readFileSync(join(workflows, 'ci-stop-closed.yml'), 'utf8');
    const group = (text: string) =>
      /^concurrency:\n(?: {2}.*\n)*? {2}group: (.+)$/m.exec(text)?.[1];
    const name = /^name: (.+)$/m.exec(ci)?.[1] as string;
    // Written out: in the other workflow, github.workflow is that workflow's own name.
    expect(group(stop)).toBe(group(ci)?.replace('${{ github.workflow }}', name));
    // A fork's branch may carry the name of another pull request's branch.
    expect(group(ci)).toContain('head.repo.full_name != github.repository');
    expect(group(ci)).toContain("format(':{0}', github.event.pull_request.number)");
    expect(stop).toMatch(/^ {2}cancel-in-progress: true$/m);
    expect(stop).toMatch(
      /^on:\n {2}pull_request:\n {4}branches: \[main\]\n {4}types: \[closed\]\n(?! )/m,
    );
    expect(stop).toMatch(/^permissions: \{\}$/m);
    expect(stop).not.toContain('uses:');
  });
});
