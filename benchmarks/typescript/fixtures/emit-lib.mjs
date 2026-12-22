// oxc-transform ships no command, and Babel's writes same-named files over each other when given a
// file list. This is the smallest program that emits a list of files with either.
//   node emit-lib.mjs <oxc|babel> <out> [--dts] <files...>
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(join(import.meta.dirname, '../.tools/package.json'));
const load = async (id) => import(require.resolve(id));
const [tool, out, ...rest] = process.argv.slice(2);
const dts = rest[0] === '--dts';

let emit;
if (tool === 'oxc') {
  const { transform } = await load('oxc-transform');
  emit = (f, src) => transform(f, src, dts ? { typescript: { declaration: {} } } : {});
} else {
  const { transformAsync } = await load('@babel/core');
  const presets = [require.resolve('@babel/preset-typescript')];
  emit = (filename, src) =>
    transformAsync(src, { filename, presets, babelrc: false, configFile: false });
}

let bad = 0;
await Promise.all(
  rest.slice(dts ? 1 : 0).map(async (f) => {
    const r = await emit(f, readFileSync(f, 'utf8'));
    if (r.errors?.length) bad++;
    const to = join(out, f).replace(/\.ts$/, '');
    mkdirSync(dirname(to), { recursive: true });
    writeFileSync(`${to}.js`, r.code);
    if (dts) writeFileSync(`${to}.d.ts`, r.declaration ?? '');
  }),
);
if (bad) console.error(`error in ${bad} files`);
process.exit(bad ? 1 : 0);
