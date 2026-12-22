// The Vitest names linegauge's tests import, taken from Jest's own globals.
const g = require('@jest/globals');
// Vitest's `expect(value, message)`: Jest takes one argument, so the message is dropped.
const expect = Object.assign((value) => g.expect(value), g.expect);
// Vitest's `it(name, { timeout }, fn)`: Jest takes the timeout last.
const it = Object.assign(
  (name, a, b) => (typeof a === 'object' ? g.it(name, b, a.timeout) : g.it(name, a, b)),
  g.it,
);
module.exports = { ...g, expect, it, test: it, vi: g.jest };
