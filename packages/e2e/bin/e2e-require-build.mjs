#!/usr/bin/env node
// e2e-require-build <build-dir> --expect <json | file.json> [--run "<build command>"]
// Exit 0 when the build in <build-dir> carries the stamp the checks need; exit 1 with the reason
// and the command to run when it does not.
import { readFileSync } from 'node:fs';
import { buildProblem } from '../dist/build-stamp.js';

const [dir, ...rest] = process.argv.slice(2);
const flag = (name) => {
  const i = rest.indexOf(name);
  return i >= 0 ? rest[i + 1] : undefined;
};
const expect = flag('--expect');
if (!dir || !expect) {
  console.error('usage: e2e-require-build <build-dir> --expect <json | file.json> [--run "<command>"]');
  process.exit(2);
}
const expected = JSON.parse(expect.trim().startsWith('{') ? expect : readFileSync(expect, 'utf8'));
const problem = buildProblem(dir, expected, flag('--run'));
if (problem) {
  console.error(problem);
  process.exit(1);
}
