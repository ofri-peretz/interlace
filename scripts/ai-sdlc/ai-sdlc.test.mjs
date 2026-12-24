// node --test scripts/ai-sdlc/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  evaluate,
  loadedLines,
  claudeMdPath,
  CONTEXT_BUDGET_LINES,
  slug,
  REPOS,
} from './audit.mjs';
import { repoOf, emptyStats, add, summarize, scan } from './scorecard.mjs';

const ready = {
  paths: new Set([
    'AGENTS.md',
    'REVIEW.md',
    '.sdlc/checklist.yaml',
    '.github/workflows/claude-code-review.yml',
  ]),
  claudeMd: '@AGENTS.md\n',
  loaded: 20,
  settings: '{"enabledPlugins": {"typescript-lsp@claude-plugins-official": true}}',
  hasSecret: true,
};

test('a repo with every context check and review on is not premature', () => {
  const r = evaluate(ready);
  assert.equal(r.contextReady, true);
  assert.equal(r.reviewOn, true);
  assert.equal(r.premature, false);
});

test('review running over a context above budget is premature', () => {
  const r = evaluate({ ...ready, loaded: CONTEXT_BUDGET_LINES + 1 });
  assert.equal(r.contextReady, false);
  assert.equal(r.premature, true);
});

test('typescript-lsp counts only when settings.json enables the plugin', () => {
  assert.equal(evaluate({ ...ready, settings: null }).checks['typescript-lsp'], false);
  assert.equal(
    evaluate({
      ...ready,
      settings: '{"enabledPlugins": {"typescript-lsp@claude-plugins-official": false}}',
    }).checks['typescript-lsp'],
    false,
  );
  assert.equal(
    evaluate({ ...ready, settings: '{"enabledMcpjsonServers": ["codegraph"]}' }).contextReady,
    false,
  );
});

test('CLAUDE.md counts at the root or under .claude/, root first', () => {
  assert.equal(claudeMdPath(new Set(['.claude/CLAUDE.md'])), '.claude/CLAUDE.md');
  assert.equal(claudeMdPath(new Set(['CLAUDE.md', '.claude/CLAUDE.md'])), 'CLAUDE.md');
  assert.equal(claudeMdPath(new Set(['docs/CLAUDE.md'])), null);
});

test('intents count under .sdlc/, docs/ or docs/sdlc/', () => {
  for (const dir of ['.sdlc/intents/', 'docs/intents/', 'docs/sdlc/intents/']) {
    assert.equal(
      evaluate({ ...ready, paths: new Set([...ready.paths, `${dir}x.md`]) }).checks.intents,
      true,
      dir,
    );
  }
  assert.equal(evaluate(ready).checks.intents, false);
});

test('a review workflow without the secret is off, not premature', () => {
  const r = evaluate({ ...ready, loaded: 999, hasSecret: false });
  assert.equal(r.reviewOn, false);
  assert.equal(r.premature, false);
});

test('loaded lines follow @imports one level', () => {
  assert.equal(
    loadedLines('@AGENTS.md\nx', (p) => (p === 'AGENTS.md' ? 'a\nb\nc' : null)),
    5,
  );
});

test('worktrees and clone names map to their repo', () => {
  assert.equal(repoOf('/Users/o/repos/ofriperetz.dev/eslint/.claude/worktrees/x'), 'eslint');
  assert.equal(repoOf('/Users/o/repos/ofriperetz.dev/eslint-wt-1712/packages'), 'eslint');
  assert.equal(repoOf('/Users/o/repos/ofriperetz.dev/blog-public'), 'blog');
  assert.equal(repoOf('/Users/o/repos/ofriperetz.dev/interlace-ds-viz'), 'interlace');
  assert.equal(repoOf('/Users/o/repos/agents/.claude/worktrees/y'), 'agents');
  assert.equal(repoOf('/Users/o/repos/ofriperetz.dev/agents-routines'), null);
  assert.equal(repoOf('/Users/o/repos/campaign-service'), null);
});

test('cache hit, start context and tokens per PR', () => {
  const s = emptyStats();
  const rec = (usage, extra = {}) => ({
    sessionId: 's',
    message: { usage },
    ...extra,
  });
  add(
    s,
    rec({
      input_tokens: 10,
      cache_creation_input_tokens: 90,
      cache_read_input_tokens: 0,
      output_tokens: 5,
    }),
    true,
  );
  add(
    s,
    rec(
      {
        input_tokens: 0,
        cache_creation_input_tokens: 0,
        cache_read_input_tokens: 100,
        output_tokens: 5,
      },
      { isSidechain: true },
    ),
    false,
  );
  const r = summarize(s, 2);
  assert.equal(r.cacheHit, 0.5);
  assert.equal(r.medianStartContext, 100);
  assert.equal(r.subagentShare, 0.5);
  assert.equal(r.inputPerPR, 100);
  assert.equal(r.freshPerPR, 50);
});

test('a plugin pinned below its latest major is reported', async () => {
  const { lagging } = await import('./audit.mjs');
  const pkg = JSON.stringify({
    devDependencies: {
      'eslint-plugin-secure-coding': '^3.2.0',
      'eslint-plugin-jwt': '^4.0.0',
      eslint: '^9',
    },
  });
  assert.deepEqual(lagging(pkg, { 'eslint-plugin-secure-coding': 6, 'eslint-plugin-jwt': 4 }), [
    'secure-coding@^3.2.0→6',
  ]);
});

import { step, statusOf, checkOf } from './next.mjs';

test('the stage machine walks an intent from draft to done, with a human at both gates', () => {
  const at = (o) => step({ slug: 's', spec: null, branchOpen: false, ...o });
  assert.equal(at({ status: 'draft' }).stage, '1 Plan');
  assert.equal(at({ status: 'review' }).who, 'agent');
  assert.equal(at({ status: 'review', spec: '# spec' }).who, 'human');
  assert.match(
    at({ status: 'approved', spec: '**Check:** `npm test`' }).next,
    /^\/goal `npm test` exits 0/,
  );
  assert.match(at({ status: 'approved', spec: '# no check' }).next, /names no \*\*Check:\*\*/);
  assert.equal(at({ status: 'approved', spec: 'x', branchOpen: true }).who, 'human');
  assert.equal(at({ status: 'shipped' }).who, null);
  assert.equal(at({ status: 'dropped' }).who, null);
});

test('status and check are read from both intent spellings in use', () => {
  assert.equal(statusOf('**Status:** approved · **Opened:** 2026-09-07'), 'approved');
  assert.equal(statusOf('Author: x. Status: review.'), 'review');
  assert.equal(statusOf('# no status line'), 'draft');
  assert.equal(checkOf('**Check:** `npx vitest run`'), 'npx vitest run');
  assert.equal(checkOf(null), null);
});

test('next.mjs runs as a command from a symlinked temp dir, the way the skill calls it', async () => {
  const { mkdtempSync, copyFileSync, mkdirSync, writeFileSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { spawnSync } = await import('node:child_process');
  const dir = mkdtempSync(join(tmpdir(), 'next-')); // macOS: /var/… is a symlink to /private/var/…
  copyFileSync(new URL('./next.mjs', import.meta.url), join(dir, 'next.mjs'));
  mkdirSync(join(dir, 'repo/.sdlc/intents/x'), { recursive: true });
  writeFileSync(join(dir, 'repo/.sdlc/intents/x/intent.md'), '**Status:** draft\n');
  const r = spawnSync(process.execPath, [join(dir, 'next.mjs'), join(dir, 'repo'), 'x'], {
    encoding: 'utf8',
  });
  assert.equal(r.status, 1, 'a draft intent is agent work');
  assert.match(r.stdout, /1 Plan/);
});

test('install reports a user skill that is missing or edited, and none once copied', async () => {
  const { mkdtempSync, cpSync, writeFileSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { drift, SKILLS } = await import('./install.mjs');
  const dest = mkdtempSync(join(tmpdir(), 'skills-'));
  assert.deepEqual(drift(dest), SKILLS, 'all missing');
  for (const n of SKILLS)
    cpSync(new URL(`../../docs/ai-sdlc/skills/${n}`, import.meta.url), join(dest, n), {
      recursive: true,
    });
  assert.deepEqual(drift(dest), []);
  writeFileSync(join(dest, SKILLS[0], 'SKILL.md'), 'edited by hand');
  assert.deepEqual(drift(dest), [SKILLS[0]]);
});

test('slug keeps owner/name entries and prefixes bare names with the owner', () => {
  assert.equal(slug('eslint'), 'ofri-peretz/eslint');
  assert.equal(slug('lanaihq/lanai'), 'lanaihq/lanai');
  assert.ok(REPOS.includes('lanaihq/lanai'));
});

test('an owner/name repo keys sessions by its entry, matched on the clone name', () => {
  assert.equal(repoOf('/Users/o/repos/lanai/src'), 'lanaihq/lanai');
  assert.equal(repoOf('/Users/o/repos/ofriperetz.dev/lanai-wt-3'), 'lanaihq/lanai');
});

test('glossary counts only when CLAUDE.md points the agent at it', async () => {
  const withFile = {
    ...ready,
    paths: new Set([...ready.paths, 'GLOSSARY.md']),
  };
  assert.equal(evaluate(withFile).checks.glossary, false);
  assert.equal(evaluate({ ...withFile, claudeMd: 'Terms: GLOSSARY.md\n' }).checks.glossary, true);
});

test('planning skills need plan, grill-me and domain-modeling; the PR template needs the marker', async () => {
  const { PR_CHECKLIST_MARKER } = await import('./audit.mjs');
  const skills = ['plan', 'grill-me', 'domain-modeling'].map((s) => `.claude/skills/${s}/SKILL.md`);
  assert.equal(
    evaluate({ ...ready, paths: new Set([...ready.paths, ...skills]) }).checks['planning skills'],
    true,
  );
  assert.equal(
    evaluate({ ...ready, paths: new Set([...ready.paths, ...skills.slice(1)]) }).checks[
      'planning skills'
    ],
    false,
  );
  assert.equal(evaluate({ ...ready, prTemplate: '## Why' }).checks['PR checklist'], false);
  assert.equal(
    evaluate({ ...ready, prTemplate: `<!-- ${PR_CHECKLIST_MARKER} -->` }).checks['PR checklist'],
    true,
  );
});

test('the score ratchet fails a drop, ignores an unreadable repo, and never lowers', async () => {
  const { regressions, raise } = await import('./audit.mjs');
  const row = (repo, n, readable = true) => ({
    repo,
    readable,
    checks: Object.fromEntries([...Array(4)].map((_, i) => [i, i < n])),
  });
  assert.deepEqual(regressions([row('a', 2), row('b', 3)], { a: 3, b: 3 }), ['a 2/4 < 3']);
  assert.deepEqual(regressions([row('a', 0, false)], { a: 3 }), []);
  assert.deepEqual(raise([row('a', 2), row('b', 4), row('c', 0, false)], { a: 3, b: 3, c: 2 }), {
    a: 3,
    b: 4,
    c: 2,
  });
});

// CI-duration band (docs/ai-sdlc/FAST-CI.md).
import {
  wallClock,
  percentile,
  grade,
  summarize as summarizeCi,
  issueBody,
} from './ci-duration.mjs';
import { spawnSync } from 'node:child_process';

const run = (name, start, end, conclusion = 'success') => ({
  name,
  started_at: `2026-12-06T10:${start}Z`,
  completed_at: end && `2026-12-06T10:${end}Z`,
  conclusion,
});
const b = { budgetMinutes: 5, ceilingMinutes: 10 };

test('the clock runs from the first started check to the last required one ending', () => {
  const runs = [
    run('lint', '00:30', '02:00'),
    run('test', '01:00', '04:30'),
    run('storybook', '00:00', '20:00'),
    run('canary', '00:00', '00:00', 'skipped'),
  ];
  assert.equal(wallClock(runs, ['lint', 'test']), 270); // storybook starts the clock, does not end it
  assert.equal(wallClock(runs, []), 1200); // no ruleset: every check counts
  assert.equal(wallClock([run('test', '00:00', null)], ['test']), null); // still running
  assert.equal(wallClock([...runs, run('test', '50:00', '55:00')], ['lint', 'test']), 270); // a later re-run is ignored
});

test('p90 grades the repo: ≤5 on target, 5–10 over budget, >10 incident', () => {
  assert.equal(percentile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 90), 9);
  assert.equal(percentile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 50), 5);
  assert.equal(grade(300, b), 'on target');
  assert.equal(grade(301, b), 'over budget');
  assert.equal(grade(601, b), 'incident');
  assert.equal(grade(null, b), 'no data');
  assert.equal(summarizeCi('x', [60, 60, 60, 60, 60, 60, 60, 60, 900, 900], b).status, 'incident'); // 2 slow runs in 10 reach p90
});

test('the issue carries an intent, and an incident says so', () => {
  const r = { repo: 'x', n: 20, p50: 400, p90: 700, status: 'incident' };
  assert.match(issueBody(r, b), /^\*\*Maintain-stage incident\*\*/);
  assert.match(issueBody(r, b), /# Intent: bring x presubmit under 5 minutes/);
  assert.doesNotMatch(issueBody({ ...r, status: 'over budget' }, b), /incident/);
});

test('--check fails on the synthetic over-budget fixture', () => {
  const fixture = new URL('./fixtures/ci-duration-over-budget.json', import.meta.url).pathname;
  const res = spawnSync(
    process.execPath,
    [new URL('./ci-duration.mjs', import.meta.url).pathname, '--fixture', fixture, '--check'],
    { encoding: 'utf8' },
  );
  assert.equal(res.status, 1);
  assert.match(res.stderr, /OVER BUDGET synthetic-over-budget: p90 7m30s/);
  assert.doesNotMatch(res.stderr, /synthetic-on-target/);
});

test('scan skips a stray file in the projects dir (vc.bak crashed it with ENOTDIR)', async () => {
  const { mkdtempSync, writeFileSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const root = mkdtempSync(join(tmpdir(), 'scorecard-'));
  writeFileSync(join(root, 'vc.bak'), '');
  await assert.doesNotReject(scan(1, root));
});

test('a CLAUDE.md that shouts its rules fails the emphasis check', () => {
  assert.equal(evaluate(ready).checks['no emphasis words'], true);
  const shouty = '# Rules\n- IMPORTANT: never use --no-verify.\n- You MUST run the tests.\n';
  assert.equal(evaluate({ ...ready, claudeMd: shouty }).checks['no emphasis words'], false);
});

test('skill triggers: a model-invocable skill whose description says no "Use when" fails', async () => {
  const { untriggered } = await import('./audit.mjs');
  const skill = (d, extra = '') => `---\nname: x\ndescription: ${d}\n${extra}---\n# x\n`;
  const ok = [
    {
      path: '.claude/skills/a/SKILL.md',
      text: skill('Build it. Use when a change touches the UI.'),
    },
  ];
  assert.equal(evaluate({ ...ready, skills: ok }).checks['skill triggers'], true);
  const bare = {
    path: '.claude/skills/b/SKILL.md',
    text: skill('Build it and read what renders.'),
  };
  assert.equal(evaluate({ ...ready, skills: [...ok, bare] }).checks['skill triggers'], false);
  assert.deepEqual(untriggered([bare]), [bare.path]);
  const manual = {
    path: '.claude/skills/c/SKILL.md',
    text: skill('Weekly digest.', 'disable-model-invocation: true\n'),
  };
  assert.deepEqual(untriggered([manual]), [], 'a skill only a person can invoke needs no trigger');
  assert.equal(evaluate(ready).checks['skill triggers'], false, 'no skills, nothing to pass');
});

test('the skills ai-sdlc:install rolls out say when to use them and do not shout', async () => {
  const { readFileSync } = await import('node:fs');
  const { untriggered, EMPHASIS } = await import('./audit.mjs');
  const { SKILLS } = await import('./install.mjs');
  const skills = SKILLS.map((n) => ({
    path: n,
    text: readFileSync(new URL(`../../docs/ai-sdlc/skills/${n}/SKILL.md`, import.meta.url), 'utf8'),
  }));
  assert.deepEqual(untriggered(skills), []);
  assert.deepEqual(
    skills.filter((s) => !/^## Gotchas\b/m.test(s.text)).map((s) => s.path),
    [],
  );
  // Words quoted in code spans name the pattern; they are not emphasis.
  assert.deepEqual(
    skills.filter((s) => EMPHASIS.test(s.text.replace(/`[^`]*`/g, ''))).map((s) => s.path),
    [],
  );
});

import { doublingDays, summarise, gaps } from './review-metrics.mjs';

const pr = (repo, number, title, created, merged, body = '', reviewers = []) => ({
  repo,
  number,
  title,
  body,
  createdAt: `2026-11-${created}Z`,
  mergedAt: merged && `2026-11-${merged}Z`,
  author: { login: 'me' },
  reviews: {
    nodes: reviewers.map((login) => ({
      author: { login, __typename: 'Bot' },
      submittedAt: `2026-11-${created}Z`,
    })),
  },
  comments: { nodes: [] },
});

test('doubling time comes from a log-linear fit of 30-day buckets, null when flat or too short', () => {
  assert.equal(doublingDays([10, 20, 40, 80]), 30);
  assert.equal(doublingDays([10, 10, 10]), null);
  assert.equal(doublingDays([10, 20]), null);
});

test('a fix blames an earlier PR only when it says so, and never a release', () => {
  const prs = [
    pr('x', 1, 'feat: a', '01T00:00:00', '01T01:00:00'),
    pr('x', 2, 'chore(release): v1', '01T00:00:00', '01T02:00:00'),
    pr('x', 3, 'feat: b', '01T00:00:00', '01T03:00:00'),
    pr('x', 4, 'fix: regression from #1', '02T00:00:00', '02T01:00:00'),
    pr(
      'x',
      5,
      'fix: scheduled issue sweep',
      '02T00:00:00',
      '02T02:00:00',
      'Touches #3 and #2, see #2 regressed',
    ),
  ];
  const s = summarise(prs, {
    since: '2026-11-01',
    now: Date.parse('2026-11-03'),
  });
  assert.equal(s.escapedPer1000, 200); // #1 only: #3 is merely listed, #2 is a release
  assert.equal(s.revertsPer1000, 0);
});

test('no merged PRs reports n/a (null), never 0', () => {
  const s = summarise([], {
    since: '2026-11-01',
    now: Date.parse('2026-11-03'),
  });
  assert.equal(s.merged, 0);
  for (const k of ['ttmMedianH', 'agentReviewedPct', 'escapedPer1000', 'reviewRoundsMean'])
    assert.equal(s[k], null, k);
});

test('gaps lists every band metric we are behind on, and skips n/a', () => {
  const band = {
    doublingDaysMax: 45,
    reviewRoundsMeanMax: 1.32,
    escapedPer1000Max: 1.6,
    ttmMedianHMax: 2,
  };
  assert.deepEqual(
    gaps(
      {
        doublingDays: 44,
        reviewRoundsMean: 1.3,
        escapedPer1000: 7,
        ttmMedianH: 0.5,
      },
      band,
    ),
    ['escapedPer1000 7 > 1.6'],
  );
  assert.deepEqual(
    gaps(
      {
        doublingDays: null,
        reviewRoundsMean: 2,
        escapedPer1000: null,
        ttmMedianH: null,
      },
      band,
    ),
    ['reviewRoundsMean 2 > 1.32'],
  );
});

import { segment, behind, windows, cycleStartOf, cycleOf, redCauses, missed } from './pace.mjs';

// Raw search results for one segment: merged counts per 30-day window, everything else flat.
const raw = (counts) =>
  Object.assign(
    {},
    ...counts.map((n, i) => ({
      [`w${i}m`]: { issueCount: n },
      [`w${i}g`]: { issueCount: n },
      [`w${i}o`]: { issueCount: n },
      [`w${i}x`]: { issueCount: 0 },
      [`w${i}r`]: { issueCount: 0 },
      [`w${i}b1`]: { issueCount: 3 },
      [`w${i}b2`]: { issueCount: 0 },
      [`w${i}t`]: {
        nodes: [
          {
            createdAt: '2026-11-01T00:00:00Z',
            mergedAt: '2026-11-01T02:00:00Z',
          },
        ],
      },
    })),
  );

test('pace: a segment doubling every 57 days is behind a 30-day band; every 30 days is not', () => {
  const w = windows(Date.parse('2026-12-13'), 4);
  const slow = segment(raw([100, 144, 207, 300]), w); // ×1.44 a month ≈ 57 days
  const fast = segment(raw([100, 200, 400, 800]), w);
  assert.equal(slow.trendDoublingDays, 57);
  assert.equal(fast.trendDoublingDays, 30);
  assert.deepEqual(behind({ slow, fast }, { doublingDaysMax: 30 }), [
    'slow: doubles every 57 days > 30',
  ]);
  assert.equal(fast.rows[3].ttmMedianH, 2);
  assert.equal(fast.rows[3].backlogAtEnd, 3);
});

test('pace: a segment with no merged PRs has no baseline and is reported, not failed', () => {
  const w = windows(Date.parse('2026-12-13'), 4);
  assert.deepEqual(
    behind({ ringosec: segment(raw([0, 0, 0, 0]), w) }, { doublingDaysMax: 30 }),
    [],
  );
});

import { stableUnrequired } from './required-checks.mjs';

test('required-checks: only a check green on every main run and not yet required is reported', () => {
  const run = (...ok) => ({
    contexts: {
      nodes: [
        ...ok.map((name) => ({ name, conclusion: 'SUCCESS' })),
        {
          name: 'flaky',
          conclusion: ok.includes('flaky') ? 'SUCCESS' : 'FAILURE',
        },
        { context: 'legacy-status', state: 'SUCCESS' },
      ],
    },
  });
  const runs = [run('lint', 'test', 'flaky'), run('lint', 'test'), run('lint', 'test', 'docs')];
  assert.deepEqual(stableUnrequired(runs, new Set(['lint'])), ['legacy-status', 'test']);
  assert.deepEqual(stableUnrequired([], new Set()), []);
  assert.deepEqual(stableUnrequired([run('Vercel – app', 'review')], new Set()), ['legacy-status']);
});

test('model-eval: finds the build commit of an intent and scores a model without calling one', async () => {
  const { mkdtempSync, mkdirSync, writeFileSync, readFileSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { execFileSync } = await import('node:child_process');
  const { closedIntents, evalModel, record } = await import('./model-eval.mjs');
  const repo = mkdtempSync(join(tmpdir(), 'model-eval-'));
  const git = (...a) =>
    execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], {
      cwd: repo,
    });
  const put = (p, s) => (
    mkdirSync(join(repo, p, '..'), { recursive: true }),
    writeFileSync(join(repo, p), s)
  );
  git('init', '-q');
  put('docs/intents/x/intent.md', '**Status:** approved\n');
  put('docs/intents/x/spec.md', '**Check:** `node a.js`\n');
  put('a.js', 'old\n');
  git('add', '.');
  git('commit', '-qm', 'spec');
  put('docs/intents/x/intent.md', '**Status:** shipped\n');
  put('a.js', 'new\n');
  git('commit', '-qam', 'build');
  put('docs/intents/y/spec.md', 'bulk\n'); // spec and code in one commit: no spec before, so no case
  put('b.js', 'b\n');
  git('add', '.');
  git('commit', '-qm', 'bulk');

  const cases = closedIntents(repo);
  assert.deepEqual(
    cases.map((c) => [c.slug, c.files]),
    [['x', ['a.js']]],
  );
  assert.match(cases[0].diff, /\+new/);
  assert.match(cases[0].intent, /approved/, 'the model sees the intent as of the parent commit');

  const prompts = [];
  const ask = (model, prompt) => (
    prompts.push([model, prompt]),
    {
      text: model === 'judge' ? 'PASS\nsame change' : '+new',
      costUsd: 0.5,
      ms: 2000,
    }
  );
  const run = evalModel({ cases, model: 'm', judge: 'judge', ask });
  assert.equal(prompts.length, 2);
  assert.match(prompts[0][1], /--- a\.js\nold/, 'files are shown as they were before the build');
  assert.match(prompts[1][1], /# Reference diff[\s\S]*\+new/);
  assert.deepEqual(
    [run.cases, run.passed, run.passRate, run.costUsd, run.seconds],
    [1, 1, 1, 0.5, 2],
  );

  const failing = evalModel({
    cases,
    model: 'n',
    judge: 'judge',
    ask: (m) =>
      m === 'judge' ? { text: 'FAIL\nno', costUsd: 0, ms: 0 } : { text: '', costUsd: 1, ms: 0 },
  });
  assert.equal(failing.passed, 0);
  const out = join(repo, '.sdlc/evals/models.json');
  record(out, run);
  record(out, failing);
  assert.deepEqual(
    Object.keys(JSON.parse(readFileSync(out, 'utf8')).models),
    ['m', 'n'],
    'a new model sits beside the current one',
  );
});

test('pace: a last window under the green floor, or upstream under its merge share, is behind', () => {
  const w = windows(Date.parse('2026-12-13'), 4);
  const s = segment(raw([100, 200, 400, 800]), w);
  s.rows[3].greenPct = 67.8;
  s.rows[3].mergedPerOpenedPct = 40.1;
  const band = {
    doublingDaysMax: 30,
    greenPctMin: 90,
    mergedPerOpenedPctMin: { upstream: 60 },
  };
  assert.deepEqual(behind({ own: s, upstream: s }, band), [
    'own: green 67.8% < 90',
    'upstream: green 67.8% < 90',
    'upstream: merges 40.1% of opened < 60',
  ]);
});

test('pace-cadence: the cycle steps from its anchor, and a segment under its run-rate is behind', () => {
  assert.equal(
    new Date(cycleStartOf(Date.parse('2027-01-20'), '2026-12-14')).toISOString().slice(0, 10),
    '2027-01-13',
  );
  const c = cycleOf(1785, 200, 2); // target 3570, two days gone: pace 238
  assert.deepEqual(c, { target: 3570, toDate: 200, pace: 238, daysGone: 2 });
  const w = windows(Date.parse('2026-12-14'), 4);
  const s = segment(raw([100, 200, 400, 800]), w);
  s.cycle = c;
  assert.deepEqual(behind({ own: s }, { doublingDaysMax: 30 }), ['own: 200 < pace 238']);
});

test('pace-cadence: upstream backlog growing past the band is behind', () => {
  const w = windows(Date.parse('2026-12-14'), 4);
  const s = segment(raw([100, 200, 400, 800]), w);
  s.rows[2].backlogAtEnd = 18;
  s.rows[3].backlogAtEnd = 345;
  assert.deepEqual(behind({ upstream: s }, { doublingDaysMax: 30, upstreamBacklogGrowthMax: 0 }), [
    'upstream: backlog 345 > 18',
  ]);
});

test("pace-cadence: red causes rank failing check names; a miss is reported on the cycle's first day", () => {
  const pr = (...bad) => ({
    commits: {
      nodes: [
        {
          commit: {
            statusCheckRollup: {
              contexts: {
                nodes: [
                  ...bad.map((name) => ({ name, conclusion: 'FAILURE' })),
                  { name: 'ok', conclusion: 'SUCCESS' },
                  { context: 'ci/legacy', state: 'ERROR' },
                ],
              },
            },
          },
        },
      ],
    },
  });
  assert.deepEqual(
    redCauses([
      pr('lint', 'test'),
      pr('test'),
      { commits: { nodes: [{ commit: { statusCheckRollup: null } }] } },
    ]),
    [
      ['ci/legacy', 2],
      ['test', 2],
      ['lint', 1],
    ],
  );
  const w = windows(Date.parse('2026-12-14'), 4);
  const segs = {
    own: segment(raw([100, 200, 400, 700]), w),
    ringosec: segment(raw([0, 0, 0, 0]), w),
  };
  segs.own.cycle = cycleOf(700, 0, 0.5);
  assert.deepEqual(
    missed(segs).map((m) => m.seg),
    ['own'],
  );
  segs.own.cycle.daysGone = 3;
  assert.deepEqual(missed(segs), []);
});

test('pace: reverts past the band are behind, so doubling cannot be bought with slop', () => {
  const w = windows(Date.parse('2026-12-14'), 4);
  const s = segment(raw([100, 200, 400, 800]), w);
  s.rows[3].revertsPer1000 = 6;
  assert.deepEqual(behind({ own: s }, { doublingDaysMax: 30, revertsPer1000Max: 5 }), [
    'own: reverts 6/1000 > 5',
  ]);
  s.rows[3].revertsPer1000 = 4;
  assert.deepEqual(behind({ own: s }, { doublingDaysMax: 30, revertsPer1000Max: 5 }), []);
});

test('skill gotchas: every skill records the failures it already hit', () => {
  const ok = {
    path: '.claude/skills/a/SKILL.md',
    text: '---\ndescription: Use when x\n---\n## Gotchas\n- y',
  };
  const bare = {
    path: '.claude/skills/b/SKILL.md',
    text: '---\ndescription: Use when x\n---\nbody',
  };
  assert.equal(evaluate({ ...ready, skills: [ok] }).checks['skill gotchas'], true);
  assert.equal(evaluate({ ...ready, skills: [ok, bare] }).checks['skill gotchas'], false);
  assert.equal(evaluate({ ...ready, skills: [] }).checks['skill gotchas'], false);
});

test('corrections: a correction without a check never grows past the ledger cap', () => {
  const md = readFileSync(new URL('../../docs/ai-sdlc/corrections.md', import.meta.url), 'utf8');
  const cap = Number(md.match(/open-max: (\d+)/)[1]);
  const open = md.split('\n').filter((l) => /^\|.*\|\s*none\s*\|/.test(l)).length;
  assert.ok(
    open <= cap,
    `${open} corrections have no check, cap ${cap}: add the check, or lower nothing`,
  );
});

// A disable or ignore comment is a workaround with an excuse attached. The count only goes down:
// fix the root cause, then lower EXCUSES_MAX in the same PR. The two words count in comments only:
// story text may say "workaround".
const EXCUSES_MAX = 49;
test('excuse comments: eslint-disable, ts-ignore and "workaround" never grow', () => {
  const r = spawnSync(
    'git',
    [
      'grep',
      '-nE',
      String.raw`eslint-disable|@ts-ignore|@ts-expect-error|@ts-nocheck|(//|\*).*(HACK|workaround)`,
      '--',
      '*.ts',
      '*.tsx',
      '*.mjs',
      '*.js',
      ':!**/fixtures/**',
      ':!**/*.test.*',
    ],
    { encoding: 'utf8' },
  );
  const hits = r.stdout.split('\n').filter(Boolean);
  assert.ok(
    hits.length <= EXCUSES_MAX,
    `${hits.length} excuse comments > ${EXCUSES_MAX}. Fix the cause instead:\n${hits.slice(EXCUSES_MAX).join('\n')}`,
  );
});

import { drift } from './repo-baseline.mjs';

test('repo baseline names each missing setting, nothing when on baseline', () => {
  const ok = { autoMergeAllowed: true, deleteBranchOnMerge: true, label: { name: 'needs-ofri' } };
  assert.deepEqual(drift(ok), []);
  assert.deepEqual(drift({ ...ok, autoMergeAllowed: false, label: null }), [
    'allow_auto_merge',
    'label',
  ]);
  assert.deepEqual(drift({ ...ok, deleteBranchOnMerge: false }), ['delete_branch_on_merge']);
  assert.deepEqual(drift({ ...ok, autoMergeAllowed: false, isPrivate: true }), []);
});
