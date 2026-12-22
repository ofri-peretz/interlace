// Jest on Vitest-style tests: `vitest` imports resolve to a shim over Jest's globals, TypeScript is
// transpiled by @swc/jest (no type check, as in Vitest), and ESM `.js` specifiers map to `.ts`.
const { join } = require('node:path');
module.exports = {
  rootDir: process.cwd(),
  testMatch: ['**/*.test.ts'],
  // Two files are left out for every runner; contenders/test.json says why.
  testPathIgnorePatterns: ['/node_modules/', '/dist/', '/(check|cli-truncate)\\.test\\.ts$'],
  // ESM-only dependencies (wrap-ansi, strip-ansi, …) go through @swc/jest too.
  transformIgnorePatterns: [],
  transform: {
    '^.+\\.(t|j)sx?$': [require.resolve('@swc/jest', { paths: [join(__dirname, '../.tools')] })],
  },
  moduleNameMapper: {
    '^vitest$': join(__dirname, 'jest-vitest-shim.cjs'),
    '^(\\.{1,2}/.*)\\.js$': '$1',
  },
};
