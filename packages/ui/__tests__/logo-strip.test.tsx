import { render, screen } from '@testing-library/react';
import axe from 'axe-core';
import * as React from 'react';
import { describe, expect, it } from 'vitest';

import { LogoStrip, MIN_VIEWPORT } from '../src/patterns/logo-strip.js';

const LOGOS = [
  { name: 'Acme', src: '/acme.svg' },
  { name: 'Globex', mark: <svg viewBox="0 0 10 10"><rect width="10" height="10" /></svg>, href: '/customers/globex' },
];

describe('LogoStrip', () => {
  it('names every logo, image or inline mark, and labels the section', () => {
    render(<LogoStrip logos={LOGOS} />);
    expect(screen.getByRole('img', { name: 'Acme' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Globex' }).getAttribute('href')).toBe('/customers/globex');
    expect(screen.getByRole('region', { name: 'Trusted by teams at' })).toBeTruthy();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });

  it('is static: no marquee, no animation classes', () => {
    const { container } = render(<LogoStrip logos={LOGOS} />);
    expect(container.innerHTML).not.toMatch(/animate-|marquee/);
    expect(container.firstElementChild!.getAttribute('data-min-viewport')).toBe(String(MIN_VIEWPORT));
  });

  it('has no axe violations', async () => {
    const { container } = render(<LogoStrip logos={LOGOS} label="Used by" />);
    const results = await axe.run(container, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(results.violations.map((v) => v.id)).toEqual([]);
  });
});
