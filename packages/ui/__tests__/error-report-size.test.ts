// @vitest-environment node
/**
 * The first load carries `reportError` and `installGlobalHandlers` and nothing else. This bundles
 * that, as a page would (minified, tree-shaken, gzipped), and fails when it grows past the budget
 * or when anything a diagnostics screen needs (restore rules, text formatting, listeners, the
 * fallback copy) comes along. On the commit before the split the same bundle was 1,412 B.
 */
import { build } from 'esbuild';
import { gzipSync } from 'node:zlib';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

async function bundle(code: string): Promise<{ text: string; gzip: number }> {
  const out = await build({
    stdin: { contents: code, resolveDir: root, loader: 'ts' },
    bundle: true,
    minify: true,
    format: 'esm',
    write: false,
    define: { 'process.env.NODE_ENV': '"production"' },
  });
  const file = out.outputFiles[0]!;
  return { text: file.text, gzip: gzipSync(file.contents, { level: 9 }).length };
}

/** Gzipped bytes the first load may spend on error reporting. Lower it when it falls; never raise it. */
const FIRST_LOAD_BUDGET = 1000;

describe('error reporting on the first load', () => {
  it('stays inside the budget and carries none of the rest', async () => {
    const { text, gzip } = await bundle(
      `import { reportError, installGlobalHandlers } from './src/lib/error-report-core.ts';
       installGlobalHandlers(); reportError(new Error('x'), 'w');`,
    );
    expect(gzip).toBeLessThanOrEqual(FIRST_LOAD_BUDGET);
    expect(text).not.toContain('DateTimeFormat'); // formatReports
    expect(text).not.toContain('Something went wrong'); // fallback copy
    expect(text).not.toContain('isInteger'); // parseReports
    expect(text).not.toContain('subscribe'); // listeners
  });

  it('keeps the old import path whole, and the whole costs more than the first load', async () => {
    const lean = await bundle(
      `import { reportError } from './src/lib/error-report-core.ts'; reportError('x', 'w');`,
    );
    const whole = await bundle(`import * as all from './src/lib/error-report.ts'; console.log(all);`);
    expect(whole.gzip).toBeGreaterThan(lean.gzip);
    expect(whole.text).toContain('DateTimeFormat');
  });
});
