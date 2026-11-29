import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export interface BuildStampConfig {
  /** The build directory the checks serve (`.next`, `dist`). */
  dir: string;
  /** The environment the checks need, as the build stamped it. */
  expect: Record<string, string>;
  /** The command that makes the right build; printed with the reason. */
  buildCommand?: string;
}

/**
 * A Playwright `globalSetup`: refuses a build that is not the one the checks need, and says what to
 * run. The check runs as a separate process, as an ES module would change how the runner loads the
 * app's own env module.
 *
 *   export default buildStamp({ dir: '.next', expect: E2E_ENV, buildCommand: 'npm run e2e:build' });
 */
export function buildStamp(config: BuildStampConfig): () => void {
  return () => {
    const bin = fileURLToPath(new URL('../bin/e2e-require-build.mjs', import.meta.url));
    const args = [bin, config.dir, '--expect', JSON.stringify(config.expect)];
    if (config.buildCommand) args.push('--run', config.buildCommand);
    try {
      execFileSync(process.execPath, args, { stdio: 'pipe' });
    } catch (e) {
      throw new Error(String((e as { stderr: Buffer }).stderr));
    }
  };
}
