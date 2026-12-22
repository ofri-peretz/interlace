/**
 * State styles match a state the element can really be in. Base UI renders
 * checkbox, radio, switch and slider thumb as non-form elements and keeps
 * disabled tabs and accordion triggers focusable, so CSS `:disabled` never
 * matches them; the active tab carries `data-active`, not `data-selected`.
 * Each case renders the state and asks whether its style applies.
 */
import { render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '../src/primitives/accordion.js';
import { Checkbox } from '../src/primitives/checkbox.js';
import { Collapsible, CollapsibleTrigger } from '../src/primitives/collapsible.js';
import { Dialog, DialogContent, DialogTitle } from '../src/primitives/dialog.js';
import { Label } from '../src/primitives/label.js';
import { RadioGroup, RadioGroupItem } from '../src/primitives/radio-group.js';
import { Sheet, SheetContent, SheetTitle } from '../src/primitives/sheet.js';
import { SimpleSlider } from '../src/primitives/slider.js';
import { Switch } from '../src/primitives/switch.js';
import { Tabs, TabsList, TabsTrigger } from '../src/primitives/tabs.js';

/** Selector for one Tailwind state variant, or null when it is not a state on the element or its peer. */
function selectorOf(variant: string): string | null {
  const peer = variant.startsWith('peer-');
  const own = peer ? variant.slice(5) : variant;
  const data = /^data-(?:\[([\w-]+)\]|([\w-]+))$/.exec(own);
  const state =
    own === 'disabled'
      ? ':disabled'
      : own === 'aria-disabled'
        ? '[aria-disabled="true"]'
        : data
          ? `[data-${data[1] ?? data[2]}]`
          : null;
  return state && (peer ? `.peer${state} ~ *` : state);
}

/** True when `utility` is in force on `el` through a state variant. */
function applies(el: Element, utility: string): boolean {
  return [...el.classList].some((cls) => {
    const at = cls.lastIndexOf(':');
    const selector = at > 0 && cls.slice(at + 1) === utility ? selectorOf(cls.slice(0, at)) : null;
    return selector !== null && el.matches(selector);
  });
}

describe('disabled controls look disabled', () => {
  const cases: [string, ReactElement, () => Element | null][] = [
    ['Checkbox', <Checkbox disabled aria-label="x" />, () => screen.getByRole('checkbox')],
    [
      'RadioGroupItem',
      <RadioGroup>
        <RadioGroupItem disabled value="a" aria-label="x" />
      </RadioGroup>,
      () => screen.getByRole('radio'),
    ],
    ['Switch', <Switch disabled aria-label="x" />, () => screen.getByRole('switch')],
    [
      'Slider',
      <SimpleSlider disabled defaultValue={20} label="x" />,
      () => document.querySelector('[data-slot="slider-control"]'),
    ],
    [
      'TabsTrigger',
      <Tabs defaultValue="b">
        <TabsList>
          <TabsTrigger value="a" disabled>
            A
          </TabsTrigger>
          <TabsTrigger value="b">B</TabsTrigger>
        </TabsList>
      </Tabs>,
      () => screen.getByRole('tab', { name: 'A' }),
    ],
    [
      'AccordionTrigger',
      <Accordion>
        <AccordionItem value="a">
          <AccordionTrigger disabled>A</AccordionTrigger>
        </AccordionItem>
      </Accordion>,
      () => screen.getByRole('button'),
    ],
    [
      'CollapsibleTrigger',
      <Collapsible disabled>
        <CollapsibleTrigger>A</CollapsibleTrigger>
      </Collapsible>,
      () => screen.getByRole('button'),
    ],
    [
      'Label after a disabled checkbox',
      <div>
        <Checkbox disabled id="c" />
        <Label htmlFor="c">Name</Label>
      </div>,
      () => screen.getByText('Name'),
    ],
    [
      'Label after a disabled radio',
      <RadioGroup>
        <RadioGroupItem disabled value="a" id="r" />
        <Label htmlFor="r">Name</Label>
      </RadioGroup>,
      () => screen.getByText('Name'),
    ],
    [
      'Label after a disabled switch',
      <div>
        <Switch disabled id="s" />
        <Label htmlFor="s">Name</Label>
      </div>,
      () => screen.getByText('Name'),
    ],
  ];

  it.each(cases)('%s', (_name, ui, find) => {
    render(ui);
    const el = find();
    expect(el).not.toBeNull();
    expect(applies(el!, 'opacity-50')).toBe(true);
  });
});

describe('selected state', () => {
  it('raises only the active tab', () => {
    render(
      <Tabs defaultValue="b">
        <TabsList>
          <TabsTrigger value="a">A</TabsTrigger>
          <TabsTrigger value="b">B</TabsTrigger>
        </TabsList>
      </Tabs>,
    );
    expect(applies(screen.getByRole('tab', { name: 'B' }), 'bg-background')).toBe(true);
    expect(applies(screen.getByRole('tab', { name: 'A' }), 'bg-background')).toBe(false);
  });
});

describe('no style waits for a state the part never has', () => {
  it.each([
    [
      'Dialog',
      <Dialog open>
        <DialogContent>
          <DialogTitle>T</DialogTitle>
        </DialogContent>
      </Dialog>,
      'dialog-close',
    ],
    [
      'Sheet',
      <Sheet open>
        <SheetContent>
          <SheetTitle>T</SheetTitle>
        </SheetContent>
      </Sheet>,
      'sheet-close-x',
    ],
  ])('%s close button', (_name, ui, slot) => {
    render(ui);
    const close = document.querySelector(`[data-slot="${slot}"]`);
    expect(close).not.toBeNull();
    expect(close!.className).not.toMatch(/data-\[open\]/);
  });
});

describe('accordion height', () => {
  // tw-animate's accordion keyframes read Radix, Bits and Reka height variables,
  // never Base UI's, so the panel snapped. It collapses its own grid row instead.
  it('collapses a grid row, with the padding inside the clipping node', () => {
    render(
      <Accordion defaultValue={['a']}>
        <AccordionItem value="a">
          <AccordionTrigger>A</AccordionTrigger>
          <AccordionContent>Body</AccordionContent>
        </AccordionItem>
      </Accordion>,
    );
    const panel = document.querySelector('[data-slot="accordion-content"]')!;
    expect(panel.className).not.toMatch(/animate-accordion/);
    expect(panel.className).toContain('data-[ending-style]:grid-rows-[0fr]');
    const clip = panel.firstElementChild!;
    expect(clip.className).toBe('min-h-0 overflow-hidden');
    expect(clip.querySelector('[data-slot="accordion-content-inner"]')).not.toBeNull();
  });
});
