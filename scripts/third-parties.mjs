// Fail on any direct dependency that docs/third-parties.md does not list (ported from ringosec/lab).
// Usage: node scripts/third-parties.mjs [repo-dir ...]   (default: this repo, as "interlace")
// Each extra dir is labelled by its folder name: ../burgee -> burgee.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';

const root = resolve(new URL('..', import.meta.url).pathname);
const doc = process.env.THIRD_PARTIES_DOC ?? join(root, 'docs/third-parties.md');
const KINDS = new Set(['ours', 'platform', 'utility', 'types']);
// Test corpora and vendored incumbent suites are not our dependencies (the doc says so too).
const SKIP = /(^|\/)(vendor|benchmarks?|evals|examples|fixtures?|mutation|docker|\.github)\//;
const FIELDS = ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies'];

const text = readFileSync(doc, 'utf8');
const rows = text
  .slice(text.indexOf('\n## Inventory'))
  .split('\n')
  .map((l) => l.match(/^\| (\S+) \| ([a-z,-]+) \| (\S+) \|/))
  .filter((m) => m && m[1] !== 'Package');
const badKind = rows.filter((m) => !KINDS.has(m[3])).map((m) => `${m[1]}: ${m[3]}`);
if (badKind.length) {
  console.error(`kind must be one of ${[...KINDS].join(', ')}:\n  ${badKind.join('\n  ')}`);
  process.exit(1);
}
const listed = new Set(rows.flatMap((m) => m[2].split(',').map((r) => `${r}:${m[1]}`)));

const dirs = process.argv.length > 2 ? process.argv.slice(2).map((d) => resolve(d)) : [root];
const unlisted = new Set();
for (const dir of dirs) {
  const repo = dir === root ? 'interlace' : basename(dir);
  const files = execFileSync('git', ['ls-files', 'package.json', '**/package.json'], { cwd: dir, encoding: 'utf8' })
    .split('\n')
    .filter((f) => f && !SKIP.test(f));
  for (const f of files) {
    const p = JSON.parse(readFileSync(join(dir, f), 'utf8'));
    for (const field of FIELDS)
      for (const [dep, v] of Object.entries(p[field] ?? {}))
        if (!/^(workspace|file|link):/.test(v) && !listed.has(`${repo}:${dep}`)) unlisted.add(`${repo}: ${dep} (${f})`);
  }
}
if (unlisted.size) {
  console.error(
    `not in docs/third-parties.md (add a row to its Inventory: kind, and what keeps it or replaces it):\n  ${[...unlisted].join('\n  ')}`,
  );
  process.exit(1);
}
console.log(`ok: ${dirs.length} repo(s), every dependency listed`);
