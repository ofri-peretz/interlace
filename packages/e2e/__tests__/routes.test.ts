import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { appRoutes, files, filesEndingWith, nextApp, uncovered } from '../src/routes.js';

const dirs: string[] = [];
function tree(paths: string[]): string {
  const dir = mkdtempSync(join(tmpdir(), 'routes-'));
  dirs.push(dir);
  for (const p of paths) {
    mkdirSync(dirname(join(dir, p)), { recursive: true });
    writeFileSync(join(dir, p), '');
  }
  return dir;
}
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true });
});

describe('nextApp', () => {
  it('reads pages of every extension, the root not-found and route groups', () => {
    expect(nextApp('page.tsx')).toEqual(['/']);
    expect(nextApp('daily/practice/page.js')).toEqual(['/daily/practice']);
    expect(nextApp('answers/[id]/page.mdx')).toEqual(['/answers/[id]']);
    expect(nextApp('(group)/about/page.ts')).toEqual(['/about']);
    expect(nextApp('not-found.tsx')).toEqual(['/_not-found']);
  });
  it('ignores everything that is not a page', () => {
    for (const f of ['layout.tsx', 'daily/loading.tsx', 'daily/not-found.tsx', 'daily/page.css', 'page.tsx.bak', 'dir/mypage.tsx'])
      expect(nextApp(f)).toEqual([]);
  });
});

describe('files', () => {
  it('serves the folder of each file that matches', () => {
    const adapter = files(/index\.html$/);
    expect(adapter('index.html')).toEqual(['/']);
    expect(adapter('docs/a/index.html')).toEqual(['/docs/a']);
    expect(adapter('docs/a/other.html')).toEqual([]);
  });
});

describe('filesEndingWith', () => {
  it('serves the folder of each file with that name, and the root for a file at the root', () => {
    const adapter = filesEndingWith('index.html');
    expect(adapter('docs/a/index.html')).toEqual(['/docs/a']);
    expect(adapter('index.html')).toEqual(['/']);
    expect(adapter('docs/a/other.html')).toEqual([]);
  });
});

describe('appRoutes and uncovered', () => {
  const paths = ['page.tsx', 'daily/page.tsx', 'answers/[id]/page.tsx', '(g)/about/page.tsx', 'not-found.tsx', 'layout.tsx'];
  it('lists every route sorted, once', () => {
    expect(appRoutes(tree(paths), 'nextApp')).toEqual(['/', '/_not-found', '/about', '/answers/[id]', '/daily']);
  });
  it('takes any adapter', () => {
    expect(appRoutes(tree(['a/index.html', 'b/index.html']), files(/index\.html$/))).toEqual(['/a', '/b']);
  });
  it('names the routes no page entry opens', () => {
    const dir = tree(paths);
    expect(uncovered(dir, 'nextApp', [{ route: '/' }, { route: '/daily' }, { route: '/answers/[id]' }])).toEqual(['/_not-found', '/about']);
    expect(uncovered(dir, nextApp, [{ route: '/' }, { route: '/daily' }, { route: '/answers/[id]' }, { route: '/about' }, { route: '/_not-found' }])).toEqual([]);
  });
});
