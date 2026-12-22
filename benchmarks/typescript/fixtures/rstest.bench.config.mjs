// linegauge's tests import `vitest`; the shim beside this file sends that to Rstest's own exports.
import { fileURLToPath } from 'node:url';
export default {
  include: ['src/**/*.test.ts'],
  exclude: ['**/{check,cli-truncate}.test.ts'],
  // Installed packages are external by default, which would skip the alias and load the real Vitest.
  output: { bundleDependencies: ['vitest'] },
  resolve: {
    alias: { vitest$: fileURLToPath(new URL('./rstest-vitest-shim.mjs', import.meta.url)) },
  },
  tools: { rspack: { resolve: { extensionAlias: { '.js': ['.ts', '.js'] } } } },
};
