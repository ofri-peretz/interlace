// The Jest benchmark setup, plus what coverage needs: source maps, so lines are counted in the
// TypeScript source and not in swc's output, and the V8 provider, whose line counts agree with the
// other tools (the default Babel one instruments swc's output and reports covered lines as missed).
const base = require('./jest.bench.config.cjs');
const [[pattern, [swc]]] = Object.entries(base.transform);
module.exports = {
  ...base,
  coverageProvider: 'v8',
  transform: {
    [pattern]: [
      swc,
      { sourceMaps: 'inline', jsc: { target: 'es2022', parser: { syntax: 'typescript' } } },
    ],
  },
};
