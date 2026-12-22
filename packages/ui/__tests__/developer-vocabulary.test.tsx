/**
 * Developer vocabulary locks: line numbers, exit status, the prompt caret and
 * tree lines are variants of components we already have. Each one is drawn, so
 * it never reaches the clipboard, and each one that carries meaning also says
 * it in words.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import axe from 'axe-core';
import * as React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TerminalReplay } from '../src/patterns/terminal-replay.js';
import { CodeBlock } from '../src/primitives/code-block.js';
import { List, ListItem } from '../src/primitives/list.js';
import { Prose } from '../src/primitives/prose.js';

const slot = (name: string) => document.querySelector<HTMLElement>(`[data-slot="${name}"]`)!;

function reduceMotion() {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('prefers-reduced-motion'),
    media: query,
    addEventListener() {},
    removeEventListener() {},
  }));
}

afterEach(() => vi.unstubAllGlobals());

describe('CodeBlock lineNumbers', () => {
  it('is off by default and leaves a plain string alone', () => {
    render(<CodeBlock>{'a\nb'}</CodeBlock>);
    expect(slot('code-block').hasAttribute('data-line-numbers')).toBe(false);
    expect(document.querySelectorAll('.line')).toHaveLength(0);
  });

  it('numbers every line of a plain string, without a phantom last line', () => {
    render(<CodeBlock lineNumbers>{'a\n\nb\n'}</CodeBlock>);
    expect(slot('code-block').hasAttribute('data-line-numbers')).toBe(true);
    expect(document.querySelectorAll('.line')).toHaveLength(3);
    expect(slot('code-block-code').textContent).toBe('a\n\nb');
  });

  it('draws the numbers in CSS, silent to screen readers, and skips removed lines', () => {
    render(<CodeBlock lineNumbers>{'a'}</CodeBlock>);
    const pre = slot('code-block-pre').className;
    expect(pre).toContain("[&_.line]:after:content-[counter(line)_/_'']");
    expect(pre).toContain('[&_.line:not(.remove)]:[counter-increment:line]');
    expect(pre).toContain('[&_.line.diff.remove]:after:content-none');
    // An inline line and a diff row have different tops; the line box is shared.
    expect(pre).not.toMatch(/after:(top|inset-y)-/);
  });

  it('copies the source exactly as it was given', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const { findByText } = render(<CodeBlock lineNumbers>{'a\nb\n'}</CodeBlock>);
    fireEvent.click(slot('code-block-copy'));
    await findByText('Copied');
    expect(writeText).toHaveBeenCalledWith('a\nb\n');
  });
});

describe('TerminalReplay exit status and caret', () => {
  it('says the exit code in words, on screen and in the transcript', () => {
    reduceMotion();
    render(
      <TerminalReplay
        steps={[
          { prompt: 'npm run lint', output: '1 problem', exitCode: 1 },
          { prompt: 'npm run lint', exitCode: 0 },
        ]}
      />,
    );
    const marks = [...document.querySelectorAll<HTMLElement>('[data-slot="terminal-replay-exit"]')];
    expect(marks.map((m) => m.textContent)).toEqual(['exit 1', 'exit 0']);
    expect(marks[0]!.className).toContain('text-destructive');
    expect(marks[1]!.className).toContain('text-success');
    expect(document.querySelector('figcaption')!.textContent).toBe(
      '$ npm run lint\n1 problem\nexit 1\n$ npm run lint\nexit 0',
    );
  });

  it('shows no status for a step without one', () => {
    reduceMotion();
    render(<TerminalReplay steps={[{ prompt: 'ls' }]} />);
    expect(slot('terminal-replay-exit')).toBeNull();
  });

  it('rests on a still caret only once the session is done', () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    }));
    const { unmount } = render(<TerminalReplay steps={[{ prompt: 'a' }, { prompt: 'b' }]} />);
    expect(slot('terminal-replay-caret')).toBeNull();
    unmount();
    reduceMotion();
    render(<TerminalReplay steps={[{ prompt: 'a' }, { prompt: 'b' }]} />);
    expect(slot('terminal-replay-caret').className).toContain('bg-strand-a');
    expect(slot('terminal-replay-caret').className).not.toContain('animate');
  });
});

describe('List marker="tree"', () => {
  const tree = (density?: 'compact') => (
    <List marker="tree" density={density} aria-label="Files">
      <ListItem>
        src
        <List marker="tree" aria-label="src">
          <ListItem>index.ts</ListItem>
        </List>
      </ListItem>
      <ListItem>package.json</ListItem>
    </List>
  );

  it('is a nested ul with hidden, text-free branch lines', async () => {
    const { container } = render(tree());
    const list = screen.getByRole('list', { name: 'Files' });
    expect(list.tagName).toBe('UL');
    expect(list.dataset.marker).toBe('tree');
    for (const mark of container.querySelectorAll('[data-slot="list-marker"]')) {
      expect(mark.getAttribute('aria-hidden')).toBe('true');
      expect(mark.textContent).toBe('');
    }
    expect(
      (await axe.run(container, { rules: { region: { enabled: false } } })).violations,
    ).toEqual([]);
  });

  it('spaces rows with padding so the trunk never breaks, and ends it at the last row', () => {
    render(tree('compact'));
    const { className } = screen.getByRole('list', { name: 'Files' });
    expect(className).toContain('[&>li]:pb-2');
    expect(className).not.toContain('space-y');
    expect(className).toContain('[&>li:last-child>[data-slot=list-marker]]:after:hidden');
  });

  it('draws the branches in a tone that clears 3:1, not the hairline border', () => {
    const { container } = render(tree());
    const { className } = container.querySelector('[data-slot="list-marker"]')!;
    expect(className).toContain('group-data-[marker=tree]/list:text-muted-foreground');
    expect(className).not.toContain('text-border');
  });
});

describe('code reads left to right on a right-to-left page', () => {
  it('pins the direction of the code, not of the frame around it', () => {
    render(
      <div dir="rtl">
        <CodeBlock>{'fn();'}</CodeBlock>
        <TerminalReplay title="~/app" steps={[{ prompt: 'npx eslint .', output: '' }]} />
        <Prose data-testid="prose">
          <pre>fn();</pre>
        </Prose>
      </div>,
    );
    expect(slot('code-block-pre').dir).toBe('ltr');
    expect(slot('code-block').dir).toBe('');
    expect(slot('terminal-replay-screen').dir).toBe('ltr');
    expect(screen.getByTestId('prose').className).toContain('[&_pre]:[direction:ltr]');
  });
});
