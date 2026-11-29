import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { stampProblem } from './model.js';

export const STAMP_FILE = 'e2e-env.json';

/** Called by the app's e2e build, after it builds: records the environment the checks need. */
export function writeBuildStamp(dir: string, env: Record<string, string>): void {
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, STAMP_FILE), JSON.stringify(env, null, 2) + '\n');
}

/** The reason the build in `dir` is not the one the checks need (with the command that makes it), or null. */
export function buildProblem(dir: string, expected: Record<string, string>, buildCommand?: string): string | null {
  const file = join(dir, STAMP_FILE);
  const problem = stampProblem(existsSync(file) ? readFileSync(file, 'utf8') : null, expected);
  if (!problem) return null;
  const run = buildCommand ? `\nRun: ${buildCommand}` : '';
  return `${dir}: ${problem}. A plain build, which a git hook may run, replaces the one the checks need.${run}`;
}
