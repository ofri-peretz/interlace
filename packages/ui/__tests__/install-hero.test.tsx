import { act, fireEvent, render, screen } from '@testing-library/react';
import axe from 'axe-core';
import * as React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { HEADLINE_MAX_WORDS, InstallHero, MIN_VIEWPORT } from '../src/patterns/install-hero.js';

const COMMAND = 'npx interlace-ui add @interlace/button';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const hero = (props: Partial<React.ComponentProps<typeof InstallHero>> = {}) =>
  render(<InstallHero headline="Ship the design system your agents can read" command={COMMAND} docsHref="/docs" {...props} />);

describe('InstallHero', () => {
  it('copies the exact command, without the prompt sign', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const onCopied = vi.fn();
    hero({ onCopied });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy install command' }));
    });
    expect(writeText).toHaveBeenCalledWith(COMMAND);
    expect(onCopied).toHaveBeenCalledWith(COMMAND);
    expect(screen.getByRole('button', { name: 'Copied' })).toBeTruthy();
  });

  it('does not claim "Copied" when the clipboard write fails', async () => {
    vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn().mockRejectedValue(new Error('denied')) } });
    hero();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy install command' }));
    });
    expect(screen.queryByRole('button', { name: 'Copied' })).toBeNull();
  });

  it('puts the headline in an h1 that names the section, and the docs as a link', () => {
    hero();
    const h1 = screen.getByRole('heading', { level: 1 });
    expect(screen.getByRole('region', { name: h1.textContent! })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Read the docs' }).getAttribute('href')).toBe('/docs');
    expect(document.querySelector('[data-slot="hero"]')!.getAttribute('data-min-viewport')).toBe(String(MIN_VIEWPORT));
  });

  it(`warns in development when the headline runs past ${HEADLINE_MAX_WORDS} words`, () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    hero({ headline: 'one two three four five six seven eight nine ten eleven twelve thirteen' });
    expect(warn).toHaveBeenCalledOnce();
  });

  it('renders the visual slot', () => {
    hero({ visual: <div data-testid="visual" /> });
    expect(screen.getByTestId('visual')).toBeTruthy();
  });

  it('has no axe violations', async () => {
    const { container } = hero({ visual: <div>Terminal</div> });
    const results = await axe.run(container, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(results.violations.map((v) => v.id)).toEqual([]);
  });
});
