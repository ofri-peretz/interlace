import { readFileSync } from 'node:fs';
import { CONDITIONS, CHECK_IDS, FIXES } from './model.js';
import { appRoutes, filesEndingWith, nextApp, type RouteAdapter } from './routes.js';

export interface Io {
  out: (line: string) => void;
  err: (line: string) => void;
}

const USAGE = `interlace-e2e routes <dir> [--adapter nextApp | --adapter "<file name suffix>"] [--listed <routes.json>]
  Lists the routes under <dir>; with --listed (a JSON array of routes), only those it lacks. Exit 1 if any.
interlace-e2e conditions --json
  The default reading conditions.
interlace-e2e checks --json
  Every check id with its smallest fix.`;

/** Runs one command; returns the exit code. */
export function run(argv: string[], io: Io): number {
  const [cmd, ...rest] = argv;
  const flag = (name: string) => {
    const i = rest.indexOf(name);
    return i >= 0 ? rest[i + 1] : undefined;
  };
  if (cmd === 'conditions') {
    io.out(JSON.stringify(CONDITIONS, null, 2));
    return 0;
  }
  if (cmd === 'checks') {
    io.out(JSON.stringify(CHECK_IDS.map((id) => ({ id, fix: FIXES[id] })), null, 2));
    return 0;
  }
  if (cmd === 'routes' && rest[0] && !rest[0].startsWith('--')) {
    const pattern = flag('--adapter');
    const adapter: 'nextApp' | RouteAdapter = !pattern || pattern === 'nextApp' ? nextApp : filesEndingWith(pattern);
    let routes: string[];
    try {
      routes = appRoutes(rest[0], adapter);
    } catch {
      io.err(`cannot read the routes directory ${rest[0]}`);
      return 2;
    }
    const listed = flag('--listed');
    if (!listed) {
      for (const r of routes) io.out(r);
      return 0;
    }
    const have = new Set(JSON.parse(readFileSync(listed, 'utf8')) as string[]);
    const gap = routes.filter((r) => !have.has(r));
    for (const r of gap) io.out(r);
    if (gap.length) io.err(`${gap.length} route(s) are not in the page list: add them`);
    return gap.length ? 1 : 0;
  }
  io.err(USAGE);
  return 2;
}
