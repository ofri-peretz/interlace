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

/** The class list of the one element with this data-slot. */
function classesOf(node: React.ReactElement, slot: string): string[] {
  const tag = renderToStaticMarkup(node).match(new RegExp(`<[^>]*data-slot="${slot}"[^>]*>`))?.[0];
  const list = tag?.match(/class="([^"]*)"/)?.[1];
  if (!list) throw new Error(`no classes on ${slot}`);
  return list.replaceAll('&amp;', '&').replaceAll('&#x27;', "'").split(/\s+/);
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
