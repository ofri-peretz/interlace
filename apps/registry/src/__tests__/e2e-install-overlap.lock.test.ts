import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

// `registry (e2e install, …)` has a 180 s budget from the push. The scratch app's scaffold and
// dependency install need nothing from the registry, so they run beside its `next build`.
const source = readFileSync(resolve(__dirname, '../../scripts/e2e-install.mjs'), 'utf8');
const main = source.slice(source.indexOf('const main = async'));
const at = (mark: string) => {
  const i = main.indexOf(mark);
  expect(i, `main() has no \`${mark}\``).toBeGreaterThan(-1);
  return i;
};

describe('e2e-install runs the scaffold beside the registry build', () => {
  it('starts the scaffold before it waits for the registry server', () => {
    expect(at('scaffoldApp(scratchRoot)')).toBeLessThan(at('await startRegistryServer()'));
  });

  it('waits for the scaffold, and fails on a failed one, before installing into it', () => {
    expect(at('await scaffolding')).toBeLessThan(at('install(baseUrl'));
    expect(main).toMatch(/if \(!scaffold\.step\.ok\) \{[\s\S]{0,80}return finish\(1\)/);
  });
});
