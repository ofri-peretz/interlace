// Holds @interlace/ui at 100% coverage over its two CI shards, with nothing to install.
// At 100% the join is a union: each statement, function and branch must run in some shard.
// Vitest 4 maps coverage from the source's syntax tree, so every shard numbers them alike.
//
//   node scripts/ui-coverage-join.mjs <shard's coverage-final.json> <…>
import { readFileSync } from 'node:fs';
import { relative } from 'node:path';
import { pathToFileURL } from 'node:url';

/** What no shard ran, as `file:line kind`; throws when the reports cannot be joined. */
export function uncovered(reports) {
  if (reports.length < 2) throw new Error(`expected every shard's report, got ${reports.length}`);
  // A pull request that changes no covered file: ui-test-affected.mjs says so with null.
  if (reports.every((report) => report === null)) return [];
  if (reports.includes(null)) throw new Error('the shards disagree on whether code changed');
  const files = Object.keys(reports[0]).sort();
  if (files.length === 0) throw new Error('the coverage reports name no file');
  const missing = [];
  for (const file of files) {
    const shards = reports.map((report) => report[file]);
    for (const [hits, map] of [
      ['s', 'statementMap'],
      ['f', 'fnMap'],
      ['b', 'branchMap'],
    ]) {
      if (new Set(shards.map((shard) => JSON.stringify(shard?.[map]))).size !== 1)
        throw new Error(`the shards disagree on the ${map} of ${file}`);
      for (const [id, place] of Object.entries(shards[0][map])) {
        const counts = shards.map((shard) => [shard[hits][id]].flat());
        counts[0].forEach((_, arm) => {
          if (counts.some((count) => count[arm] > 0)) return;
          const at = place.locations?.[arm]?.start?.line ?? (place.loc ?? place).start.line;
          missing.push(`${file}:${at} ${map.replace('Map', '')}`);
        });
      }
    }
  }
  for (const report of reports)
    if (Object.keys(report).sort().join('\n') !== files.join('\n'))
      throw new Error('the shards report different files');
  return missing;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const reports = process.argv.slice(2).map((path) => JSON.parse(readFileSync(path, 'utf8')));
  const missing = uncovered(reports);
  for (const place of missing) console.error(`not covered: ${relative(process.cwd(), place)}`);
  console.log(
    `${Object.keys(reports[0] ?? {}).length} files, ${missing.length} places not covered`,
  );
  process.exitCode = missing.length > 0 ? 1 : 0;
}
