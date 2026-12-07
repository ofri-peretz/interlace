import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';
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

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: { target, cssTarget: target },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
});
