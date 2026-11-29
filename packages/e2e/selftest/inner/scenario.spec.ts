// The spec an app would write: `definePageChecks(config)`. Which config is chosen by SCENARIO.
import { CONDITIONS, definePageChecks, withStorage, type PageChecksConfig, type PageEntry } from '../../src/index.js';

const page = (name: string, extra: Partial<PageEntry> = {}): PageEntry => ({
  name,
  path: `/${name}/`,
  route: `/${name}`,
  ...extra,
});

const reading = withStorage(CONDITIONS, {
  'text-150-390': { 'fixture-text-size': '2xl' },
  'contrast-more-390': { 'fixture-contrast': 'more' },
});
const light = reading.slice(0, 1);
const reflow320 = reading.filter((c) => c.name === 'reflow-320');
const notFound = page('not-found', { path: '/no-such-page/', route: '/_not-found', status: 404, expectConsole: ['404'] });
const here = (file: string) => new URL(`./known/${file}`, import.meta.url).pathname;
const routes = { dir: new URL('../../fixtures/routes/next-app', import.meta.url).pathname, adapter: 'nextApp' } as const;

const SCENARIOS: Record<string, PageChecksConfig> = {
  // Every check on a clean site, the not-found page, a first-paint selector and a settle page.
  clean: {
    pages: [page('clean', { route: '/' }), notFound],
    conditions: reading,
    firstPaint: [{ page: 'clean', selector: '#lead' }],
    settle: { pages: ['clean'] },
    known: here('none.json'),
  },
  // One page of the routes directory is missing from the list: only the route test is red.
  'routes-gap': {
    pages: [
      page('home', { path: '/clean/', route: '/' }),
      page('daily', { path: '/clean/', route: '/daily' }),
      page('answers', { path: '/clean/', route: '/answers/[id]' }),
      page('missing-not-found', { path: '/no-such-page/', route: '/_not-found', status: 404, expectConsole: ['404'] }),
    ],
    conditions: light,
    routes,
    known: here('none.json'),
  },
  // Only the not-found page is missing from the list: its file must count as a route.
  'routes-gap-not-found': {
    pages: [
      page('home', { path: '/clean/', route: '/' }),
      page('about', { path: '/clean/', route: '/about' }),
      page('daily', { path: '/clean/', route: '/daily' }),
      page('answers', { path: '/clean/', route: '/answers/[id]' }),
    ],
    conditions: light,
    routes,
    known: here('none.json'),
  },
  // A failure the team knows about: listed, so the suite is green and the result says "known".
  'known-failing': {
    pages: [page('broken-reflow')],
    conditions: reflow320,
    known: here('reflow-broken.json'),
  },
  // The same failure, not listed: red, and the message says what to do.
  unlisted: { pages: [page('broken-reflow')], conditions: reflow320, known: here('none.json') },
  // A listed failure that now passes: red, with the line to delete.
  'known-stale': { pages: [page('clean')], conditions: light, known: here('stale.json') },
  // A listed id that no check could ever produce.
  'known-typo': { pages: [page('clean')], conditions: light, known: here('typo.json') },
  // A request to a stray host and a console error: red after the test, though the checks pass.
  guards: {
    pages: [page('broken-stray'), page('broken-console')],
    conditions: light,
    known: here('none.json'),
  },
  // The default conditions with no storage keys given: refused at load, with the reason.
  misconfigured: { pages: [page('clean')], known: here('none.json') },
};

const scenario = SCENARIOS[process.env.SCENARIO ?? ''];
if (!scenario) throw new Error(`no scenario "${process.env.SCENARIO}"`);
definePageChecks(scenario);
