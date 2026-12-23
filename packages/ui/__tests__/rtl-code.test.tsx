/**
 * Code reads left to right on every page. Without its own direction, a
 * right-to-left page moves the punctuation: `verify(token);` paints as
 * `;(verify(token`. Same for a time axis, whose links are placed from the left.
 */
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { DotVote } from '../src/games/dot-vote.js';
import { CodeWindow } from '../src/patterns/code-window.js';
import { InstallHero } from '../src/patterns/install-hero.js';
import { LintPlayground } from '../src/patterns/lint-playground.js';
import { TimelineMap } from '../src/patterns/timeline-map.js';
import { CodeEditor } from '../src/primitives/code-editor.js';

afterEach(cleanup);

const rtl = (ui: React.ReactNode) => render(<div dir="rtl">{ui}</div>).container;
const dirOf = (c: HTMLElement, selector: string) =>
  c.querySelector(selector)?.closest('[dir]')?.getAttribute('dir');

describe('inside a right-to-left page', () => {
  it('CodeEditor keeps its code and its line bars left to right', () => {
    const c = rtl(<CodeEditor data-testid="e" label="Code" defaultValue="a();" />);
    expect(dirOf(c, 'textarea')).toBe('ltr');
    expect(dirOf(c, '[data-slot="code-editor-highlights"]')).toBe('ltr');
  });

  it('CodeWindow sets a <pre> left to right and lets the title bar follow the page', () => {
    const c = rtl(
      <CodeWindow>
        <pre>a();</pre>
      </CodeWindow>,
    );
    const frame = c.querySelector('[data-slot="code-window"]');
    expect(frame?.className).toContain('[&_pre]:[direction:ltr]');
    expect(frame?.hasAttribute('dir')).toBe(false);
  });

  it('InstallHero keeps the $ in front of the command', () => {
    const c = rtl(
      <InstallHero headline="Install it" command="npx x init" docsHref="/docs" data-testid="h" />,
    );
    expect(dirOf(c, '[data-slot="install-hero-command"] code')).toBe('ltr');
  });

  it('TimelineMap keeps its lanes, dots and links on one left edge', () => {
    const c = rtl(
      <TimelineMap
        data-testid="m"
        items={[
          { id: 'a1', href: '/a1', label: 'A1', category: 'A', date: '2026-01-01' },
          { id: 'b1', href: '/b1', label: 'B1', category: 'B', date: '2026-03-01' },
        ]}
      >
        <TimelineMap.Chart />
      </TimelineMap>,
    );
    expect(dirOf(c, '[data-slot="timeline-map-axis"]')).toBe('ltr');
  });

  it('DotVote isolates "Yours" so its gap falls between it and the idea', () => {
    const c = rtl(
      <DotVote
        question="Which?"
        ideas={[{ id: 'a', text: 'Tea' }]}
        dots={2}
        value={{ a: 1 }}
        ballots={{ p1: { a: 1 } }}
      />,
    );
    const mine = [...c.querySelectorAll('span')].find((s) => s.textContent === 'Yours: 1');
    expect(mine?.className).toContain('inline-block');
  });

  it('LintPlayground isolates the rule id and orders each message by its own text', async () => {
    const lint = async () => [
      { line: 1, ruleId: 'demo/rule', severity: 'error' as const, message: 'Say "no".' },
    ];
    const c = rtl(<LintPlayground data-testid="p" label="Try" initialCode="a" lint={lint} />);
    await expect.poll(() => c.querySelector('pre')?.getAttribute('dir')).toBe('auto');
    const rule = [...c.querySelectorAll('span')].find((s) => s.textContent === 'demo/rule');
    expect(rule?.className).toContain('inline-block');
  });
});
