import { act, fireEvent, render, screen } from '@testing-library/react';
import axe from 'axe-core';
import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { MIN_VIEWPORT, TerminalReplay } from '../src/patterns/terminal-replay.js';

const STEPS = [
  { prompt: 'npx interlace-ui init', output: 'Wrote components.json' },
  { prompt: 'npx interlace-ui add @interlace/button', output: '+ button.tsx' },
  { prompt: 'npm run build', output: 'Compiled in 2.1s' },
];

function reducedMotion(reduce: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: reduce && query.includes('prefers-reduced-motion'),
    media: query,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
  }));
}

const shownPrompts = () =>
  [...document.querySelectorAll('[data-slot="terminal-replay-step"]')].map((el) => el.textContent);
const root = () => document.querySelector('[data-slot="terminal-replay"]')!;
const tick = (ms: number) =>
  act(async () => {
    vi.advanceTimersByTime(ms);
  });

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('TerminalReplay', () => {
  it('plays the steps in order, one per stepDelay, then stops', async () => {
    reducedMotion(false);
    render(<TerminalReplay steps={STEPS} stepDelay={500} />);
    expect(shownPrompts()).toHaveLength(1);
    expect(root().getAttribute('data-state')).toBe('playing');
    await tick(500);
    expect(shownPrompts()).toHaveLength(2);
    await tick(500);
    expect(shownPrompts()[2]).toContain('npm run build');
    expect(root().getAttribute('data-state')).toBe('done');
    await tick(5000);
    expect(shownPrompts()).toHaveLength(3);
  });

  it('holds the current step while paused and resumes on Play', async () => {
    reducedMotion(false);
    render(<TerminalReplay steps={STEPS} stepDelay={500} />);
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    expect(screen.getByRole('button', { name: 'Pause' }).getAttribute('aria-pressed')).toBe('true');
    expect(root().getAttribute('data-state')).toBe('paused');
    await tick(3000);
    expect(shownPrompts()).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    await tick(500);
    expect(shownPrompts()).toHaveLength(2);
  });

  it('offers Replay once done, which starts over', async () => {
    reducedMotion(false);
    render(<TerminalReplay steps={STEPS} stepDelay={500} />);
    await tick(500);
    await tick(500);
    fireEvent.click(screen.getByRole('button', { name: 'Replay' }));
    expect(shownPrompts()).toHaveLength(1);
  });

  it('speaks the control in the labels it is given', async () => {
    reducedMotion(false);
    render(<TerminalReplay steps={STEPS} stepDelay={500} labels={{ pause: 'Pausar', replay: 'Repetir' }} />);
    expect(screen.getByRole('button', { name: 'Pausar' })).toBeTruthy();
    await tick(500);
    await tick(500);
    expect(screen.getByRole('button', { name: 'Repetir' })).toBeTruthy();
  });

  it('shows the final state at once under reduced motion, with nothing to pause', async () => {
    reducedMotion(true);
    render(<TerminalReplay steps={STEPS} />);
    expect(shownPrompts()).toHaveLength(3);
    expect(screen.queryByRole('button')).toBeNull();
    expect(root().getAttribute('data-state')).toBe('done');
  });

  it('gives assistive tech the whole transcript, not the growing screen', () => {
    reducedMotion(false);
    render(<TerminalReplay steps={STEPS} />);
    expect(document.querySelector('[data-slot="terminal-replay-screen"]')!.getAttribute('aria-hidden')).toBe('true');
    const caption = document.querySelector('figcaption')!.textContent!;
    for (const s of STEPS) expect(caption).toContain(s.output);
    expect(root().getAttribute('data-min-viewport')).toBe(String(MIN_VIEWPORT));
  });

  it('has no axe violations', async () => {
    vi.useRealTimers();
    reducedMotion(false);
    const { container } = render(<TerminalReplay steps={STEPS} title="~/app" />);
    const results = await axe.run(container, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(results.violations.map((v) => v.id)).toEqual([]);
  });
});
