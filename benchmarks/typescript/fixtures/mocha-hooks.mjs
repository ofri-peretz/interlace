// Preloaded for Mocha: sends `vitest` imports to the shim beside this file.
import { registerHooks } from 'node:module';
const shim = new URL('./mocha-vitest-shim.mjs', import.meta.url).href;
registerHooks({
  resolve: (name, ctx, next) =>
    name === 'vitest' ? { url: shim, format: 'module', shortCircuit: true } : next(name, ctx),
});
