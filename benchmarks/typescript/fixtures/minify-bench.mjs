// swc and oxc-minify through their APIs, as neither ships a one-file minify CLI. Same settings as
// the other minifiers: compress and mangle, ES module input, no source map.
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const require = createRequire(new URL('../.tools/package.json', import.meta.url));
const [tool, file] = process.argv.slice(2);
const code = readFileSync(file, 'utf8');
const minify = {
  swc: () =>
    require('@swc/core').minifySync(code, { compress: true, mangle: true, module: true }).code,
  oxc: () => {
    const r = require('oxc-minify').minifySync(file, code, { compress: true, mangle: true });
    if (r.errors?.length) throw new Error(JSON.stringify(r.errors[0]));
    return r.code;
  },
};
const out = minify[tool]();
mkdirSync('.bench-out', { recursive: true });
writeFileSync('.bench-out/out.js', out);
