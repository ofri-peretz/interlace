#!/usr/bin/env node
// PostToolUse (Edit|Write|MultiEdit): lint the one packages/ui file just written with the repo's
// oxlint and hand errors back to the agent (stderr, exit 2). Silent on a clean file; fail-soft when
// oxlint is missing or the file is elsewhere. LINT_UI_ON_EDIT=0 turns it off.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';

if (process.env.LINT_UI_ON_EDIT === '0') process.exit(0);
let file;
try {
  file = JSON.parse(readFileSync(0, 'utf8')).tool_input?.file_path;
} catch {
  process.exit(0);
}
const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const rel = file && relative(root, resolve(file));
if (!rel || !/^packages\/ui\/.*\.(tsx?|mts|mjs)$/.test(rel)) process.exit(0);
const bin = resolve(root, 'node_modules/.bin/oxlint');
if (!existsSync(bin)) process.exit(0);
const r = spawnSync(bin, ['-c', '.oxlintrc.json', '--quiet', rel], { cwd: root, encoding: 'utf8' });
if (r.status === 1) {
  process.stderr.write(`oxlint errors in ${rel}:\n${r.stdout}${r.stderr}`);
  process.exit(2);
}
