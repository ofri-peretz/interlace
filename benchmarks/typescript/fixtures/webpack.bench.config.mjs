// webpack takes the Rspack benchmark config: same entry, mode and ES module output. It reads
// TypeScript itself, so Rspack's built-in loader is left out.
import config from './rspack.bench.config.mjs';

export default { ...config, module: {} };
