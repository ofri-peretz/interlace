/**
 * Shared Workers Lock
 *
 * Most test files share a worker and its loaded modules (`isolate: false` in `vitest.config.ts`).
 * A file that replaces a module would hand the replacement to whichever file runs next, so it
 * must sit in an isolated project. And no file may fall out of every project, or run in two.
 */
import { globSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import config from '../vitest.config';

const PKG = resolve(__dirname, '..');

const projects = (config.test?.projects ?? []).map((project) => {
  const { name, include, exclude, isolate, setupFiles } = (
    project as {
      test: {
        name: string;
        include: string[];
        exclude?: string[];
        isolate?: boolean;
        setupFiles?: string[];
      };
    }
  ).test;
  const left = new Set(globSync(exclude ?? [], { cwd: PKG }));
  const files = globSync(include, { cwd: PKG }).filter((file) => !left.has(file));
  return { name, files, shared: isolate === false, setupFiles };
});

describe('shared workers lock', () => {
  it('runs every test file in exactly one project', () => {
    const all = globSync('__tests__/**/*.test.{ts,tsx}', { cwd: PKG }).sort();
    expect(all.length).toBeGreaterThan(250);
    expect(projects.flatMap((project) => project.files).sort()).toEqual(all);
  });

  it('keeps a file that replaces a module out of the shared workers', () => {
    const shared = projects.filter((project) => project.shared).flatMap((project) => project.files);
    expect(shared.length).toBeGreaterThan(200);
    const leaking = shared.filter((file) =>
      /\bvi\s*\.\s*(mock|doMock|resetModules)\s*\(/.test(readFileSync(resolve(PKG, file), 'utf8')),
    );
    expect(leaking).toEqual([]);
  });

  it('cleans the browser after every file that shares one', () => {
    const dom = projects.find((project) => project.name === 'dom');
    expect(dom?.setupFiles).toEqual(['__tests__/setup-shared-dom.ts']);
  });
});
