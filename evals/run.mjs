#!/usr/bin/env node
// Stage 4 eval + Stage 6 control band for interlace: measures UI primitives imported by at least one test, fails when a violation
// appears or the count drops below the baseline in .sdlc/bands/control-bands.json.
//   node evals/run.mjs                 # exit 1 on a violation or a breached band
//   node evals/run.mjs --write-intent  # also write the breach as a Stage 1 intent
//   node evals/run.mjs --root <dir>    # measure another tree (how the check is proven to fail)
import { writeFileSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

export async function measure(root) {
  const violations = [];
  const untested = [];
  const ui = join(root, 'packages/ui'); const tests = readdirSync(join(ui, '__tests__'), { recursive: true }).filter((f) => /\.test\.tsx?$/.test(f)).map((f) => readFileSync(join(ui, '__tests__', f), 'utf8')).join('\n'); let n = 0;
  for (const f of readdirSync(join(ui, 'src/primitives')).filter((f) => f.endsWith('.tsx'))) {
    tests.includes(`primitives/${f.slice(0, -4)}`) ? n++ : untested.push(f);
  }
  return { values: { 'primitives-tested': n }, violations };
}

const arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1] ?? true; };
const root = resolve(arg('--root') ?? '.');
const { values, violations } = await measure(root);
const bands = JSON.parse(readFileSync(new URL('../.sdlc/bands/control-bands.json', import.meta.url), 'utf8')).bands;
const breached = bands.filter((b) => (b.worse === 'lower' ? values[b.id] < b.baseline : values[b.id] > b.baseline));
for (const b of bands) console.log(`${breached.includes(b) ? 'BREACH' : 'ok    '} ${b.id}: ${values[b.id]} (baseline ${b.baseline}, worse when ${b.worse})`);
for (const v of violations.slice(0, 20)) console.log(`FAIL   ${v}`);
if (violations.length > 20) console.log(`FAIL   …and ${violations.length - 20} more`);
if (breached.length && arg('--write-intent')) {
  const stamp = new Date().toISOString().slice(0, 10), b = breached[0];
  mkdirSync('.sdlc/intents', { recursive: true });
  writeFileSync(`.sdlc/intents/${stamp}-band-${b.id}.md`, `# Intent: restore the ${b.id} band\n\nStage 6 found ${b.id} = ${values[b.id]}, baseline ${b.baseline} (worse when ${b.worse}).\n\nDiagnose the regression; do not lower the baseline to make the breach go away.\n`);
}
process.exit(breached.length || violations.length ? 1 : 0);
