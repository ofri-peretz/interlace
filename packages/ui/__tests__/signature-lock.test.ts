/**
 * Signature lock: every primitive and pattern either carries the thread or says it is quiet.
 *
 * A component that is neither is how a library drifts back to looking like everyone else's, one
 * reasonable default at a time. BRAND_PHILOSOPHY.md ("The ownership gate") decides which it is.
 *
 * New component failing here? Give it the thread where meaning crosses (selected, connected, in
 * progress, the primary action), or add it to QUIET. Inputs, labels, dialogs and tables stay quiet on
 * purpose, so the thread still means something where it does appear.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = resolve(import.meta.dirname, '../src');
/** Uses a strand token, draws a line (the draw verb), or renders a part that does. */
const THREAD =
  /(?:bg|border|text|stroke|fill|from|to|via|border-[a-z])-strand-[ab]|--strand-[ab]|stroke-dash|<(?:ThreadMark|InterlaceWeave|WeaveTexture|ThreadLines|StrandField|HeroStrand|SectionIndex|ReadingStrand)\b/;

/** Comments may talk about the thread without drawing it. */
const code = (file: string) =>
  readFileSync(resolve(SRC, file), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');

const components = ['primitives', 'patterns'].flatMap((dir) =>
  readdirSync(resolve(SRC, dir))
    .filter((f) => f.endsWith('.tsx'))
    .map((f) => `${dir}/${f.slice(0, -4)}`),
);
/** A component's look can live beside it: `button.tsx` takes its classes from `button-variants.ts`. */
const threaded = components.filter((name) =>
  [`${name}.tsx`, `${name}-variants.ts`].some(
    (file) => existsSync(resolve(SRC, file)) && THREAD.test(code(file)),
  ),
);

const QUIET = new Set([
  'primitives/accordion',
  'primitives/alert-dialog',
  'primitives/alert',
  'primitives/aspect-ratio',
  'primitives/avatar',
  'primitives/badge',
  'primitives/box',
  'primitives/breadcrumb',
  'primitives/calendar',
  'primitives/callout',
  'primitives/choice-card',
  'primitives/code-block',
  'primitives/code-editor',
  'primitives/collapsible',
  'primitives/combobox',
  'primitives/command-palette',
  'primitives/container',
  'primitives/context-menu',
  'primitives/data-state',
  'primitives/dialog',
  'primitives/direction',
  'primitives/drawer',
  'primitives/dropdown-menu',
  'primitives/featured-icon',
  'primitives/file-drop',
  'primitives/focus-ring',
  'primitives/form',
  'primitives/grade-badge',
  'primitives/grid',
  'primitives/hover-card',
  'primitives/input',
  'primitives/kbd',
  'primitives/label',
  'primitives/list',
  'primitives/meter',
  'primitives/number-field',
  'primitives/otp-field',
  'primitives/popover',
  'primitives/progress',
  'primitives/prose',
  'primitives/published-date',
  'primitives/radio-group',
  'primitives/reading-settings',
  'primitives/reading-time',
  'primitives/scroll-area',
  'primitives/section-boundary',
  'primitives/section-index',
  'primitives/section',
  'primitives/select',
  'primitives/separator',
  'primitives/sheet',
  'primitives/skeleton',
  'primitives/skip-link',
  'primitives/slider',
  'primitives/spinner',
  'primitives/stack',
  'primitives/stat-strip',
  'primitives/switch',
  'primitives/tag',
  'primitives/textarea',
  'primitives/theme-switcher',
  'primitives/toast',
  'primitives/toolbar',
  'primitives/tooltip',
  'primitives/typography',
  'primitives/visually-hidden',
  'patterns/account-menu',
  'patterns/app-header-edge',
  'patterns/app-header',
  'patterns/app-shell',
  'patterns/article-list-grid',
  'patterns/audio-player',
  'patterns/author-byline',
  'patterns/avatar-upload',
  'patterns/banner',
  'patterns/brand-logo',
  'patterns/carousel',
  'patterns/citation',
  'patterns/claim-card',
  'patterns/commitment',
  'patterns/data-table',
  'patterns/dialogue-stepper',
  'patterns/dialogue',
  'patterns/error-fallback',
  'patterns/faq',
  'patterns/feature-grid',
  'patterns/figure',
  'patterns/flip-card',
  'patterns/focus-grid',
  'patterns/footer',
  'patterns/guess-reveal',
  'patterns/handoff-notice',
  'patterns/hero-cosmic',
  'patterns/install-hero',
  'patterns/install-prompt',
  'patterns/interest-signal',
  'patterns/lint-playground',
  'patterns/listen-status',
  'patterns/logo-strip',
  'patterns/metric-band',
  'patterns/multi-step-form',
  'patterns/newsletter-form',
  'patterns/page-header',
  'patterns/photo-upload-crop',
  'patterns/photo-upload',
  'patterns/prev-next-post',
  'patterns/pricing-table',
  'patterns/pull-to-refresh',
  'patterns/reading-layout',
  'patterns/recap',
  'patterns/related-posts',
  'patterns/scope-matrix',
  'patterns/scorecard-row',
  'patterns/scroll-story',
  'patterns/section-header',
  'patterns/session-composer',
  'patterns/setup-checklist',
  'patterns/share-buttons',
  'patterns/share-image',
  'patterns/side-by-side',
  'patterns/sign-in-form',
  'patterns/sign-in-methods',
  'patterns/social-sign-in',
  'patterns/stance-list',
  'patterns/stat-card',
  'patterns/stat-group',
  'patterns/status-pills',
  'patterns/testimonial',
  'patterns/time-slot-picker',
  'patterns/timeline',
  'patterns/topbar-menu',
  'patterns/topbar-nav',
  'patterns/topbar-scroll-edge',
  'patterns/tour-card',
  'patterns/update-feed',
  'patterns/wordmark',
]);

/** `strand-b` is half of a woven pair: outside a weave it is just a second accent colour. */
const WEAVES = new Set([
  'effects/hero-strand.tsx',
  'effects/interlace-weave.tsx',
  'effects/thread-lines.tsx',
  'effects/weave-texture.tsx',
  'lib/theme-tokens.ts',
  'patterns/cta-section.tsx',
  'patterns/thread-steps.tsx',
  'patterns/timeline-map.tsx',
  'primitives/button-variants.ts',
  'primitives/thread-mark.tsx',
]);

describe('signature lock', () => {
  it('has every component carry the thread or declare itself quiet', () => {
    const undeclared = components.filter((n) => !threaded.includes(n) && !QUIET.has(n));
    expect(undeclared, 'carry the thread, or add to QUIET').toEqual([]);
  });

  it('keeps QUIET honest: nothing on it draws the thread or has been removed', () => {
    const stale = [...QUIET].filter((n) => threaded.includes(n) || !components.includes(n));
    expect(stale, 'remove from QUIET').toEqual([]);
  });

  it('uses strand-b only where two strands weave', () => {
    const files = readdirSync(SRC, { recursive: true, encoding: 'utf8' })
      .filter((f) => /\.tsx?$/.test(f))
      .filter((f) => code(f).includes('strand-b'));
    expect(files.filter((f) => !WEAVES.has(f))).toEqual([]);
  });

  it('recognises a thread and ignores one that is only mentioned', () => {
    expect(THREAD.test('className="bg-strand-a"')).toBe(true);
    expect(THREAD.test('<ThreadMark size="sm" />')).toBe(true);
    expect(threaded).toEqual(expect.arrayContaining(['primitives/button', 'primitives/checkbox']));
    expect(THREAD.test('className="bg-primary"')).toBe(false);
  });
});
