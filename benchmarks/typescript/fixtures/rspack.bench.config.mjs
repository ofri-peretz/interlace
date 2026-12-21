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
  experiments: { outputModule: true },
  stats: 'errors-only',
};
