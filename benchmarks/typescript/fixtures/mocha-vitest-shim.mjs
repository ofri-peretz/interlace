// The Vitest names linegauge's tests import, on Mocha's globals and Jest's `expect` package.
// Mocha has no `.each`, so each row becomes one test, titled by the same printf rules.
import { createRequire } from 'node:module';
import { format } from 'node:util';
const require = createRequire(new URL('../.tools/package.json', import.meta.url));
const jestExpect = require('expect').expect;
// Vitest's `expect(value, message)`: Jest's takes one argument, so the message is dropped.
export const expect = Object.assign((value) => jestExpect(value), jestExpect);
const g = globalThis;
const withEach = (fn) =>
  Object.assign((...args) => fn(...args), {
    each: (rows) => (title, body, ms) => {
      for (const row of rows) {
        const args = Array.isArray(row) ? row : [row];
        fn(format(title, ...args), () => body(...args), ms);
      }
    },
  });
export const describe = withEach(g.describe);
// Vitest's `it(name, { timeout }, fn)` and `it(name, fn, ms)`: Mocha sets the timeout on the test it returns.
export const it = withEach((name, a, b) => {
  const [fn, ms] = typeof a === 'object' ? [b, a.timeout] : [a, b];
  const t = g.it(name, fn);
  return ms === undefined ? t : t.timeout(ms);
});
export const test = it;
export const beforeAll = g.before;
export const afterAll = g.after;
export const { beforeEach, afterEach } = g;
