import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import browserslist from 'browserslist';

// The repo's browser floor (/.browserslistrc) as esbuild targets: the lowest version of each
// browser it names. esbuild has no Samsung Internet, so that entry is dropped.
const ESBUILD: Record<string, string> = { chrome: 'chrome', edge: 'edge', firefox: 'firefox', safari: 'safari', ios_saf: 'ios' };
const lowest = new Map<string, string>();
for (const q of browserslist(undefined, { path: path.resolve(__dirname, '../..') })) {
  const [name, range] = q.split(' ');
  const version = range.split('-')[0];
  const seen = lowest.get(name);
  if (ESBUILD[name] && (!seen || parseFloat(version) < parseFloat(seen))) lowest.set(name, version);
}
const target = [...lowest].map(([name, version]) => ESBUILD[name] + version);

// `@interlace/ui/<name>` resolves through the package's `exports` to `dist/`, which a fresh checkout
// has not built. Point each export that has a source file at `packages/ui/src` instead, so Storybook
// builds without building the library first and edits to a component show up without a rebuild.
const UI = path.resolve(__dirname, '../../packages/ui');
const exportsMap: Record<string, string | { default?: string }> = JSON.parse(readFileSync(path.join(UI, 'package.json'), 'utf8')).exports;
const uiSource = Object.entries(exportsMap).flatMap(([key, target]) => {
  const dist = typeof target === 'string' ? target : target.default;
  const base = dist?.replace(/^\.\/dist\//, 'src/').replace(/\.js$/, '');
  const file = base && ['.tsx', '.ts'].map((ext) => path.join(UI, base + ext)).find(existsSync);
  return file ? [{ find: new RegExp(`^@interlace/ui/${key.slice(2)}$`), replacement: file }] : [];
});
// Layers the exports map does not list (`patterns/…`, `templates/…`, `charts/…`) are the source tree
// itself: `@interlace/ui/<dir>/<name>` is `src/<dir>/<name>.ts(x)`, or `src/<dir>/<name>/index.ts(x)`.
const walk = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)],
  );
const srcRoot = path.join(UI, 'src');
const uiTree = walk(srcRoot)
  .filter((f) => /\.tsx?$/.test(f) && !/\.(test|stories|d)\.tsx?$/.test(f))
  .map((f) => {
    const name = path.relative(srcRoot, f).replace(/\.tsx?$/, '').replace(/\/index$/, '');
    return { find: new RegExp(`^@interlace/ui/${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`), replacement: f };
  });

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: { target, cssTarget: target },
  resolve: {
    alias: [{ find: '@', replacement: path.resolve(__dirname, 'src') }, ...uiSource, ...uiTree],
  },
});
