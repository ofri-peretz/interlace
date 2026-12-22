/**
 * The thread signature (BRAND_PHILOSOPHY.md, .sdlc/intents/thread-signature).
 *
 * Each everyday component carries one thread device, so it reads as Interlace
 * with the logo cropped out. These lock the device, its resting state (nothing
 * drawn until meaning crosses) and its keyboard twin.
 */
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { EmptyState } from '../src/patterns/empty-state.js';
import { Hero } from '../src/patterns/hero.js';
import { buttonVariants } from '../src/primitives/button-variants.js';
import { Card, CardLink } from '../src/primitives/card.js';
import { Tabs, TabsList, TabsTrigger } from '../src/primitives/tabs.js';
import { ArticleCard, FeaturedArticleCard } from '../src/patterns/article-card.js';
import { CodeWindowTitleBar } from '../src/patterns/code-window.js';
import { CTASection } from '../src/patterns/cta-section.js';
import { FeatureGrid } from '../src/patterns/feature-grid.js';
import { SectionHeader } from '../src/patterns/section-header.js';
import { StepNav } from '../src/patterns/step-nav.js';
import { TabBar } from '../src/patterns/tab-bar.js';
import { Topbar } from '../src/patterns/topbar.js';
import { Checkbox } from '../src/primitives/checkbox.js';
import { PaginationLink } from '../src/primitives/pagination.js';

/** The class list of the one element with this data-slot. */
function classesOf(node: React.ReactElement, slot: string): string[] {
  const tag = renderToStaticMarkup(node).match(new RegExp(`<[^>]*data-slot="${slot}"[^>]*>`))?.[0];
  const list = tag?.match(/class="([^"]*)"/)?.[1];
  if (!list) throw new Error(`no classes on ${slot}`);
  return list.replaceAll('&#x27;', "'").replaceAll('&amp;', '&').split(/\s+/);
}

const tabs = (
  <Tabs defaultValue="a">
    <TabsList>
      <TabsTrigger value="a">Findings</TabsTrigger>
    </TabsList>
  </Tabs>
);

describe('Tabs: one strand under the selected tab', () => {
  it('draws the strand from nothing on data-active', () => {
    const trigger = classesOf(tabs, 'tabs-trigger');
    expect(trigger).toEqual(
      expect.arrayContaining([
        'after:border-strand-a',
        'after:scale-x-0',
        'data-[active]:after:scale-x-100',
      ]),
    );
  });

  it('is flat: no pill, no raised face', () => {
    expect(classesOf(tabs, 'tabs-list')).not.toContain('bg-muted');
    expect(classesOf(tabs, 'tabs-trigger').filter((c) => c.includes('shadow'))).toEqual([]);
  });

  it('wraps instead of pushing the page sideways at large text', () => {
    expect(classesOf(tabs, 'tabs-list')).toContain('flex-wrap');
  });
});

describe('Button: the primary action weaves', () => {
  const primary = buttonVariants().split(/\s+/);

  it('draws both strands, on hover and on keyboard focus alike', () => {
    expect(primary).toEqual(
      expect.arrayContaining(['before:border-strand-a', 'after:border-strand-b']),
    );
    for (const side of ['before', 'after'])
      for (const state of ['hover', 'focus-visible'])
        expect(primary).toContain(`${state}:${side}:scale-x-100`);
  });

  it('steps outside the focus ring instead of filling its gap', () => {
    expect(primary).toContain('focus-visible:before:-translate-y-1.5');
    expect(primary).toContain('focus-visible:after:translate-y-1.5');
  });

  it('is the only variant that does', () => {
    for (const variant of [
      'highlight',
      'destructive',
      'outline',
      'secondary',
      'ghost',
      'link',
    ] as const)
      expect(buttonVariants({ variant })).not.toContain('strand');
  });
});

describe('Card: flat, and a linked card draws the thread', () => {
  const card = (
    <Card>
      <CardLink href="/rules">Rules</CardLink>
    </Card>
  );

  it('has no resting shadow', () => {
    expect(classesOf(card, 'card').filter((c) => c.startsWith('shadow'))).toEqual([]);
  });

  it('draws only when its link is hovered or focused', () => {
    const list = classesOf(card, 'card');
    expect(list).toContain('before:scale-x-0');
    for (const state of ['hover', 'focus-visible'])
      expect(list).toContain(`has-[[data-slot=card-link]:${state}]:before:scale-x-100`);
  });
});

describe('EmptyState: a loose thread', () => {
  it('shows the loose mark unless the caller says otherwise', () => {
    const bare = renderToStaticMarkup(<EmptyState title="No findings" />);
    expect(bare).toContain('data-slot="thread-mark"');
    expect(bare).toContain('data-state="loose"');
    expect(renderToStaticMarkup(<EmptyState title="No findings" icon={null} />)).not.toContain(
      'thread-mark',
    );
    expect(renderToStaticMarkup(<EmptyState title="No findings" icon={<b />} />)).not.toContain(
      'thread-mark',
    );
  });
});

describe('Hero: the eyebrow is a mono label on a woven mark', () => {
  it('sets both, and neither without an eyebrow', () => {
    const html = renderToStaticMarkup(<Hero eyebrow="01 — Detection" headline="Find it" />);
    expect(html).toContain('data-slot="thread-mark"');
    expect(classesOf(<Hero eyebrow="01" headline="Find it" />, 'hero-eyebrow')).toContain(
      'font-mono',
    );
    expect(renderToStaticMarkup(<Hero headline="Find it" />)).not.toContain('thread-mark');
  });
});

// ── Rollout 1: navigation and state ─────────────────────────────────────────

/** Classes of the last element with this data-slot. */
function lastClassesOf(node: React.ReactElement, slot: string): string {
  const tags = renderToStaticMarkup(node).match(new RegExp(`<[^>]*data-slot="${slot}"[^>]*>`, 'g'));
  const list = tags?.at(-1)?.match(/class="([^"]*)"/)?.[1];
  if (!list) throw new Error(`no classes on ${slot}`);
  return list;
}

describe('Navigation: the thread marks where you are', () => {
  it('runs a strand under the current page only', () => {
    const link = (current: boolean) =>
      lastClassesOf(
        <PaginationLink href="#" active={current}>
          2
        </PaginationLink>,
        'pagination-link',
      );
    expect(link(true)).toContain('after:border-strand-a');
    expect(link(false)).not.toContain('strand');
  });

  it('runs a strand beside the current step only', () => {
    const steps = [
      { id: 'a', title: 'Install', status: 'complete' as const },
      { id: 'b', title: 'Configure', status: 'current' as const },
      { id: 'c', title: 'Run', status: 'upcoming' as const },
    ];
    expect(
      renderToStaticMarkup(<StepNav steps={steps} />).match(/after:border-strand-a/g),
    ).toHaveLength(1);
  });
});

describe('Tab bar: the thread, not a grey pill', () => {
  it('draws a strand over the current tab', () => {
    const items = [{ href: '/', label: 'Rules', icon: <i /> }];
    expect(lastClassesOf(<TabBar items={items} currentHref="/" />, 'tab-bar-strand')).toContain(
      'border-strand-a',
    );
  });
});

describe('Top bar: the current link carries the thread', () => {
  it('underlines the current link in the strand colour', () => {
    const html = renderToStaticMarkup(
      <Topbar logo="Site" links={[{ href: '/rules', label: 'Rules' }]} currentHref="/rules" />,
    );
    const current = html.match(/<a[^>]*aria-current="page"[^>]*>/)?.[0] ?? '';
    expect(current).toContain('decoration-strand-a');
  });
});

describe('Checkbox: the tick is drawn', () => {
  it('starts undrawn, and only when motion is welcome', () => {
    const html = renderToStaticMarkup(<Checkbox defaultChecked aria-label="Fix on save" />);
    expect(html).toContain('stroke-dasharray:24');
    expect(html).toContain('motion-safe:data-starting-style:');
  });
});

describe('SectionHeader: the eyebrow is a mono label, like the hero', () => {
  it('sets the eyebrow in mono capitals', () => {
    const eyebrow = lastClassesOf(
      <SectionHeader eyebrow="Detection" title="Findings" />,
      'section-header-eyebrow',
    );
    expect(eyebrow).toContain('font-mono');
    expect(eyebrow).toContain('uppercase');
  });
});

// ── Rollout 2: marketing blocks ─────────────────────────────────────────────

describe('FeatureGrid: ruled columns, not boxed cards', () => {
  const html = renderToStaticMarkup(
    <FeatureGrid title="What it checks" features={[{ title: 'Detection' }, { title: 'Fixes' }]} />,
  );
  it('numbers each feature in mono', () => {
    expect(html.match(/data-slot="feature-index"/g)).toHaveLength(2);
    expect(html).toContain('>01<');
    expect(html).toContain('>02<');
  });
  it('rules the column instead of boxing it', () => {
    const feature = lastClassesOf(
      <FeatureGrid features={[{ title: 'Detection' }]} />,
      'feature',
    ).split(/\s+/);
    expect(feature).toContain('border-t');
    expect(feature).not.toContain('border');
    expect(feature).not.toContain('bg-card');
  });
});

describe('CodeWindow: an editor tab, not macOS dots', () => {
  it('marks the open file with the strand', () => {
    const bar = <CodeWindowTitleBar title="rule.ts" />;
    expect(lastClassesOf(bar, 'code-window-tab')).toContain('border-t-strand-a');
    expect(renderToStaticMarkup(bar)).not.toContain('window-control');
  });
});

describe('ArticleCard: a missing cover is a flat surface', () => {
  it('carries the thread, and leaves the title to the card body', () => {
    const html = renderToStaticMarkup(
      <ArticleCard data-testid="card" title="Rule notes" href="#" />,
    );
    expect(html).not.toContain('bg-linear-to-br');
    expect(html).toContain('data-slot="thread-mark"');
    expect(html.match(/Rule notes/g)).toHaveLength(1);
  });
  it('carries the thread on a full-bleed card too, with knots that show on the scrim', () => {
    const html = renderToStaticMarkup(
      <FeaturedArticleCard data-testid="card" title="Rule notes" href="#" />,
    );
    expect(html).toContain('data-slot="article-card-scrim"');
    expect(html).toContain('data-slot="thread-mark"');
    expect(html).toContain('[&amp;_circle]:fill-scrim-foreground');
  });
});

describe('CTASection: the woven pair heads the card', () => {
  const surface = (tone: 'subtle' | 'primary') =>
    lastClassesOf(<CTASection title="Go" variant="card" tone={tone} />, 'cta-section-surface');
  it('draws both strands on a quiet panel, none on the accent one', () => {
    expect(surface('subtle')).toContain('before:border-strand-a');
    expect(surface('subtle')).toContain('after:border-strand-b');
    expect(surface('primary')).not.toContain('border-strand');
  });
});
