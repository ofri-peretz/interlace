// The page the other dev servers serve, on Rsbuild, with its file cache on for the warm start.
import { resolve } from 'node:path';
export default {
  source: { entry: { index: resolve('bench-dev/app.js') } },
  server: { port: Number(process.env.BENCH_PORT), strictPort: true, host: 'localhost' },
  output: { distPath: { root: resolve('.bench-out') } },
  performance: { buildCache: { cacheDirectory: resolve('.bench-cache/rsbuild') } },
};
