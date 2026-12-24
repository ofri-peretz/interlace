// `definePageChecks` as an app runs it: in a process of its own, with its own config, judged by the
// exit code and the report. Each scenario is in inner/scenario.spec.ts.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

const root = fileURLToPath(new URL('..', import.meta.url));
const cli = createRequire(import.meta.url).resolve('@playwright/test/cli');

interface Spec {
  title: string;
  file: string;
  status: string;
  messages: string;
  annotations: { type: string; description?: string }[];
}

function runScenario(scenario: string) {
  const env = Object.fromEntries(
    Object.entries(process.env).filter(
      ([k]) => k === 'PLAYWRIGHT_BROWSERS_PATH' || !/^(PW_|PLAYWRIGHT)/.test(k),
    ),
  );
  const r = spawnSync(process.execPath, [cli, 'test', '-c', 'selftest/inner.config.ts'], {
    cwd: root,
    env: { ...env, SCENARIO: scenario },
    encoding: 'utf8',
    maxBuffer: 1 << 26,
  });
  const report = JSON.parse(r.stdout) as {
    errors: { message: string }[];
    suites: unknown[];
  };
  const specs: Spec[] = [];
  const walk = (suite: any, titles: string[]) => {
    for (const s of suite.specs ?? [])
      for (const t of s.tests)
        specs.push({
          title: [...titles, s.title].join(' > '),
          file: suite.file,
          status: t.status,
          messages: t.results.map((x: any) => x.error?.message ?? '').join('\n'),
          annotations: t.annotations,
        });
    for (const child of suite.suites ?? [])
      walk(child, child.title ? [...titles, child.title] : titles);
  };
  for (const s of report.suites as any[]) walk(s, []);
  const red = specs.filter((s) => s.status === 'unexpected');
  const strip = (s: string) => s.replace(/\u001b\[[0-9;]*m/g, '');
  return {
    code: r.status,
    specs,
    red: red.map((s) => ({ ...s, messages: strip(s.messages) })),
    loadErrors: report.errors.map((e) => strip(e.message)).join('\n'),
  };
}

const results = (s: ReturnType<typeof runScenario>) =>
  s.specs.flatMap((x) =>
    x.annotations
      .filter((a) => a.type === 'check')
      .map(
        (a) =>
          JSON.parse(a.description ?? '{}') as { id: string; result: string; findings: unknown[] },
      ),
  );

test('a clean site passes every check, in every condition', () => {
  const s = runScenario('clean');
  expect(s.red.map((r) => `${r.title}: ${r.messages}`)).toEqual([]);
  expect(s.code).toBe(0);
  const ids = results(s).map((r) => r.id);
  for (const id of [
    'structure clean',
    'axe clean dark-390',
    'reflow clean reflow-320',
    'axe clean contrast-more-390',
    'script-direction clean',
    'header-on-top clean 390',
    'header-on-top clean 1440',
    'reveals-arrived clean',
    'cls clean',
    'first-paint-solid clean',
    'settles clean phone',
    'settles clean desktop',
    'structure not-found',
  ])
    expect(ids).toContain(id);
  expect(results(s).every((r) => r.result === 'pass')).toBe(true);
});

test('a route that no page opens is red, and names the route', () => {
  const s = runScenario('routes-gap');
  expect(s.red.map((r) => r.title)).toEqual(['page list > every route is in the page list']);
  expect(s.red[0]?.messages).toContain('not in the page list: /about');
  expect(s.red[0]?.messages).toContain('fix: add the route to the page list');
});

test('a not-found file that no page opens is red, and names /_not-found', () => {
  const s = runScenario('routes-gap-not-found');
  expect(s.red.map((r) => r.title)).toEqual(['page list > every route is in the page list']);
  expect(s.red[0]?.messages).toContain('not in the page list: /_not-found');
});

test('a known failure is expected: the suite is green and the result says known', () => {
  const s = runScenario('known-failing');
  expect(s.red).toEqual([]);
  expect(s.code).toBe(0);
  expect(results(s).find((r) => r.id === 'reflow broken-reflow reflow-320')?.result).toBe('known');
});

test('an unlisted failure is red: page, condition, measured value and fix', () => {
  const s = runScenario('unlisted');
  expect(s.code).toBe(1);
  expect(s.red).toHaveLength(1);
  expect(s.red[0]?.messages).toMatch(
    /reflow failed on broken-reflow at reflow-320: the page scrolls sideways by \d+px\nfix: let the widest element wrap/,
  );
});

test('a listed failure that now passes is red, with the line to delete', () => {
  const s = runScenario('known-stale');
  expect(s.code).toBe(1);
  expect(s.red).toHaveLength(1);
  expect(s.red[0]?.messages).toContain(
    '"axe clean light-1440" is listed as a known failure and now passes: delete the line',
  );
});

test('a known failure that names no check is red', () => {
  const s = runScenario('known-typo');
  expect(s.red.map((r) => r.title)).toEqual([
    'page list > the known failures name checks that exist',
  ]);
  expect(s.red[0]?.messages).toContain('axe clean no-such-condition');
});

test('a stray request and a console error fail the test after it, though the checks pass', () => {
  const s = runScenario('guards');
  expect(s.code).toBe(1);
  const text = s.red.map((r) => r.messages).join('\n');
  expect(text).toContain('stray-requests failed');
  expect(text).toContain('https://tracker.example/p.gif');
  expect(text).toContain('console-errors failed');
  expect(text).toContain('console: boom');
  // Only the two pages that misbehave are red.
  expect(s.red.every((r) => /broken-(stray|console)/.test(r.title))).toBe(true);
});

test('conditions that save no reader choices are refused at load, naming them', () => {
  const s = runScenario('misconfigured');
  expect(s.code).toBe(1);
  expect(s.loadErrors).toContain('condition text-150-390 saves no reader choices');
  expect(s.loadErrors).toContain('condition contrast-more-390 saves no reader choices');
});

test('the kit never retries', () => {
  const inner = readFileSyncText('inner.config.ts');
  const outer = readFileSyncText('playwright.config.ts');
  for (const config of [inner, outer]) expect(config).toMatch(/retries: 0/);
});

function readFileSyncText(name: string) {
  return readFileSync(fileURLToPath(new URL(`./${name}`, import.meta.url)), 'utf8');
}
