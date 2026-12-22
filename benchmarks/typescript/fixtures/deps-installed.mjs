// Run in a checkout after an install: exits 1 if a dependency of the root or of a workspace cannot be
// found from that folder. An install tool that exits 0 without installing would otherwise win.
import { existsSync, globSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const read = (dir) => JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
const { workspaces = [] } = read('.');
const globs = workspaces.packages ?? workspaces;
const dirs = globSync(
  globs.filter((g) => !g.startsWith('!')),
  { exclude: globs.filter((g) => g.startsWith('!')).map((g) => g.slice(1)) },
).filter((d) => existsSync(join(d, 'package.json')));

const found = (dir, name) => {
  for (let d = resolve(dir); ; d = dirname(d)) {
    if (existsSync(join(d, 'node_modules', name, 'package.json'))) return true;
    if (d === process.cwd()) return false;
  }
};
const missing = ['.', ...dirs].flatMap((d) => {
  const { dependencies, devDependencies } = read(d);
  return Object.keys({ ...dependencies, ...devDependencies })
    .filter((n) => !found(d, n))
    .map((n) => `${d}: ${n}`);
});
if (missing.length) {
  console.error(
    `${missing.length} dependencies not installed:\n${missing.slice(0, 20).join('\n')}`,
  );
  process.exit(1);
}
