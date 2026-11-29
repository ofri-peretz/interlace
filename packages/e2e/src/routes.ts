import { readdirSync } from 'node:fs';
import { coverageGap, type PageEntry } from './model.js';

/** Turns one file of the routes directory (a `/`-separated path) into the routes it serves. */
export type RouteAdapter = (file: string) => string[];

/** Next's app router: every `page.*`, and the root `not-found.*` as `/_not-found`. Route groups drop out. */
export const nextApp: RouteAdapter = (file) => {
  if (/^not-found\.(tsx|jsx|ts|js)$/.test(file)) return ['/_not-found'];
  const m = /^(?:(.*)\/)?page\.(tsx|jsx|ts|js|mdx)$/.exec(file);
  if (!m) return [];
  const segments = (m[1] ?? '').split('/').filter((s) => s && !/^\(.*\)$/.test(s));
  return ['/' + segments.join('/')];
};

/** Any other layout: each file whose name matches serves the route of its folder. */
export function files(pattern: RegExp): RouteAdapter {
  return (file) => {
    if (!pattern.test(file)) return [];
    const folders = file.split('/').slice(0, -1);
    return ['/' + folders.join('/')];
  };
}

/** Like `files`, for a plain file-name suffix (`index.html`), with no pattern to build from a string. */
export function filesEndingWith(suffix: string): RouteAdapter {
  return (file) => (file.endsWith(suffix) ? ['/' + file.split('/').slice(0, -1).join('/')] : []);
}

/** Every route under `dir`, sorted: `/`, `/daily/practice`, `/answers/[id]`. */
export function appRoutes(dir: string, adapter: 'nextApp' | RouteAdapter): string[] {
  const read = adapter === 'nextApp' ? nextApp : adapter;
  const found = readdirSync(dir, { recursive: true })
    .map((f) => String(f).split('\\').join('/'))
    .flatMap(read);
  return [...new Set(found)].sort();
}

/** The routes under `dir` that no page entry opens. */
export function uncovered(dir: string, adapter: 'nextApp' | RouteAdapter, pages: readonly Pick<PageEntry, 'route'>[]): string[] {
  return coverageGap(appRoutes(dir, adapter), pages);
}
