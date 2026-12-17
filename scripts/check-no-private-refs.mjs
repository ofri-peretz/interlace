#!/usr/bin/env node
// This repo is public. Fails when a line a change ADDS names a private employer system.
// `--staged` reads the index (pre-commit); `--base <ref>` reads <ref>...HEAD (CI, default origin/main).
// Terms are assembled from fragments so this file never contains one itself.
import { execFileSync } from 'node:child_process';

const j = (...p) => p.join('');
export const TERMS = [j('sna', 'ppy'), j('web', 'flow'), j('ji', 'ra'), j('\\be', 'ks\\b')];
const RE = new RegExp(TERMS.join('|'), 'i');

export function scan(diff) {
  const hits = [];
  let file = '';
  for (const line of diff.split('\n')) {
    if (line.startsWith('+++ ')) file = line.slice(6);
    else if (line.startsWith('+') && RE.test(line))
      hits.push(`${file}: ${line.slice(1).trim().slice(0, 100)}`);
  }
  return hits;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const staged = process.argv.includes('--staged');
  const bi = process.argv.indexOf('--base');
  const range = bi > 0 ? process.argv[bi + 1] : 'origin/main';
  const args = staged ? ['diff', '--cached'] : ['diff', `${range}...HEAD`];
  const diff = execFileSync('git', [...args, '-U0', '--no-color'], {
    encoding: 'utf8',
    maxBuffer: 1 << 28,
  });
  const hits = scan(diff);
  if (hits.length) {
    console.error(
      `check-no-private-refs: ${hits.length} added line(s) name a private system:\n  ${hits.join('\n  ')}`,
    );
    process.exit(1);
  }
}
