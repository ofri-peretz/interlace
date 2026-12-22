// Production build of the corpus entry (BENCH_ENTRY) as an ES module library, minified like the others.
import { resolve } from 'node:path';
export default {
  mode: 'production',
  entry: resolve(process.env.BENCH_ENTRY),
  output: {
    path: resolve('.bench-out'),
    filename: 'bundle.js',
    module: true,
    library: { type: 'module' },
  },
  // linegauge is TypeScript that imports its siblings as `.js`.
  resolve: { extensionAlias: { '.js': ['.ts', '.js'] } },
  module: {
    rules: [
      {
        test: /\.ts$/,
        loader: 'builtin:swc-loader',
        options: { jsc: { parser: { syntax: 'typescript' } } },
      },
    ],
  },
  experiments: { outputModule: true },
  stats: 'errors-only',
};
