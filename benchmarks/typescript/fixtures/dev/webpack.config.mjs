// The page the other dev servers serve, on webpack-dev-server, with its file cache on for the
// warm start.
import { resolve } from 'node:path';
export default {
  mode: 'development',
  entry: resolve('bench-dev/app.js'),
  output: { path: resolve('.bench-out'), filename: 'main.js' },
  cache: { type: 'filesystem', cacheDirectory: resolve('.bench-cache/webpack') },
  devServer: {
    host: 'localhost',
    port: Number(process.env.BENCH_PORT),
    static: { directory: new URL('./webpack', import.meta.url).pathname, watch: false },
    client: { overlay: false },
  },
  stats: 'errors-only',
};
