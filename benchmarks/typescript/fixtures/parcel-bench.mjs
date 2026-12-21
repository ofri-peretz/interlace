// Parcel with one minified ES module target in .bench-out, as the other bundlers build. The CLI
// would build the corpus package.json's own targets (three.js: two, unminified) instead.
import { createRequire } from 'node:module';
const require = createRequire(new URL('../.tools/package.json', import.meta.url));
const { Parcel } = require('@parcel/core');
const [entry, cache] = process.argv.slice(2);
const parcel = new Parcel({
  entries: entry,
  defaultConfig: require.resolve('@parcel/config-default'),
  mode: 'production',
  shouldDisableCache: cache !== '--cache',
  targets: {
    bench: { distDir: '.bench-out', outputFormat: 'esmodule', isLibrary: true, optimize: true },
  },
});
await parcel.run();
