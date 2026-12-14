import { render, screen } from '@testing-library/react';
import axe from 'axe-core';
import * as React from 'react';
import { describe, expect, it } from 'vitest';

import { MetricBand, MIN_VIEWPORT } from '../src/patterns/metric-band.js';

const METRICS = [
  { value: '40%', label: 'fewer incidents' },
  { value: '2.1s', label: 'median build' },
  { value: '120k', label: 'weekly installs' },
];

describe('MetricBand', () => {
  it('renders every metric through StatGroup, value first, as hairline stats', () => {
    const { container } = render(<MetricBand metrics={METRICS} />);
    expect(container.querySelector('[data-slot="stat-group"]')).toBeTruthy();
    for (const m of METRICS) expect(screen.getByText(m.value)).toBeTruthy();
    const surfaces = [...container.querySelectorAll('[data-surface]')].map((el) => el.getAttribute('data-surface'));
    expect(surfaces).toEqual(['plain', 'plain', 'plain']);
    expect(container.firstElementChild!.getAttribute('data-min-viewport')).toBe(String(MIN_VIEWPORT));
  });

  it('names the band by its heading when there is one', () => {
    render(<MetricBand metrics={METRICS} heading="By the numbers" />);
    expect(screen.getByRole('region', { name: 'By the numbers' })).toBeTruthy();
  });

  it('is static: no count-up, no animation classes', () => {
    const { container } = render(<MetricBand metrics={METRICS} />);
    expect(container.innerHTML).not.toMatch(/animate-/);
  });

  it('has no axe violations', async () => {
    const { container } = render(<MetricBand metrics={METRICS} heading="By the numbers" />);
    const results = await axe.run(container, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(results.violations.map((v) => v.id)).toEqual([]);
  });
});
