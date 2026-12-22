// Parcel's dev server through its API: the CLI would also read the corpus package.json's own
// library targets, which are not the page.
import { createRequire } from 'node:module';
const require = createRequire(new URL('../../.tools/package.json', import.meta.url));
const { Parcel } = require('@parcel/core');
const port = Number(process.env.BENCH_PORT);
const parcel = new Parcel({
  entries: 'bench-dev/index.html',
  defaultConfig: require.resolve('@parcel/config-default'),
  mode: 'development',
  cacheDir: '.bench-cache/parcel',
  serveOptions: { port, host: 'localhost' },
  hmrOptions: { port, host: 'localhost' },
  targets: { bench: { distDir: '.bench-out', publicUrl: '/' } },
});
await parcel.watch((err, event) => {
  if (err ?? event?.diagnostics) console.error(err ?? JSON.stringify(event.diagnostics));
});
