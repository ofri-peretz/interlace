import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { run } from '../src/cli.js';

const dirs: string[] = [];
function app(pages: string[]): string {
  const dir = mkdtempSync(join(tmpdir(), 'cli-'));
  dirs.push(dir);
  for (const p of pages) {
    mkdirSync(join(dir, 'app', p), { recursive: true });
    writeFileSync(join(dir, 'app', p, 'page.tsx'), '');
  }
  return dir;
}
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true });
});

function cli(...argv: string[]) {
  const out: string[] = [];
  const err: string[] = [];
  const code = run(argv, { out: (l) => out.push(l), err: (l) => err.push(l) });
  return { code, out, err };
}

describe('interlace-e2e', () => {
  it('prints the default conditions and the checks with their fixes as JSON', () => {
    const c = cli('conditions', '--json');
    expect(JSON.parse(c.out[0] as string).map((x: { name: string }) => x.name)).toContain('reflow-320');
    const k = cli('checks', '--json');
    expect(JSON.parse(k.out[0] as string).find((x: { id: string }) => x.id === 'axe').fix).toMatch(/fix each rule/);
  });
  it('lists the routes of a directory, for the next app router or any file pattern', () => {
    const dir = app(['daily', 'answers/[id]']);
    expect(cli('routes', join(dir, 'app')).out).toEqual(['/daily', '/answers/[id]'].sort());
    expect(cli('routes', join(dir, 'app'), '--adapter', 'nextApp').code).toBe(0);
    expect(cli('routes', join(dir, 'app'), '--adapter', 'page\\.tsx$').out).toContain('/daily');
  });
  it('lists only the routes the page list lacks, and exits 1 while there are any', () => {
    const dir = app(['daily', 'about']);
    const listed = join(dir, 'listed.json');
    writeFileSync(listed, JSON.stringify(['/daily']));
    const gap = cli('routes', join(dir, 'app'), '--listed', listed);
    expect(gap.code).toBe(1);
    expect(gap.out).toEqual(['/about']);
    expect(gap.err[0]).toContain('1 route(s) are not in the page list');
    writeFileSync(listed, JSON.stringify(['/daily', '/about']));
    expect(cli('routes', join(dir, 'app'), '--listed', listed)).toMatchObject({ code: 0, out: [] });
  });
  it('says so when the directory cannot be read', () => {
    const c = cli('routes', '/no/such/dir');
    expect(c.code).toBe(2);
    expect(c.err[0]).toContain('cannot read the routes directory /no/such/dir');
  });
  it('says how to be used for anything else', () => {
    for (const argv of [[], ['nope'], ['routes'], ['routes', '--json']]) {
      const c = cli(...argv);
      expect(c.code).toBe(2);
      expect(c.err[0]).toContain('interlace-e2e routes <dir>');
    }
  });
});
