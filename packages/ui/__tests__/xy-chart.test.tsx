/**
 * AreaChart / BarChart — the axis arithmetic, the legend toggle and the
 * keyboard readout. Pointer paths need real layout and live in Storybook.
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { AreaChart, BarChart, axis } from '../src/charts/xy-chart.js';

afterEach(cleanup);

const pts = (vs: (number | null)[]) => vs.map((v, i) => ({ t: `2026-01-0${i + 1}`, v }));

describe('axis', () => {
  it('rounds the top to a nice step and starts at zero', () => {
    expect(axis([0, 37]).ticks).toEqual([0, 10, 20, 30, 40]);
    expect(axis([1_234_567]).ticks.at(-1)).toBe(1_500_000);
  });
  it('maps zero to the baseline and the top tick to the ceiling', () => {
    const a = axis([0, 80]);
    expect(a.y(0)).toBe(100);
    expect(a.y(a.ticks.at(-1)!)).toBe(0);
  });
  it('flattens an all-zero series to the baseline', () => {
    expect(axis([0, 0]).ticks).toEqual([0]);
  });
  it('ticks powers of ten on log', () => {
    expect(axis([5, 4000], 'log').ticks).toEqual([1, 10, 100, 1000, 10000]);
  });
});

describe('AreaChart', () => {
  const series = [
    { name: 'react', points: pts([10, 20, 30]) },
    { name: 'vue', points: pts([5, null, 15]) },
  ];

  it('reads the active slot out on the keyboard, biggest first, skipping gaps', () => {
    render(<AreaChart series={series} label="Downloads" />);
    const plot = screen.getByRole('group', { name: 'Downloads' });
    fireEvent.keyDown(plot, { key: 'End' });
    expect(screen.getByRole('status').textContent).toBe('2026-01-03: react 30, vue 15');
    fireEvent.keyDown(plot, { key: 'ArrowLeft' });
    expect(screen.getByRole('status').textContent).toBe('2026-01-02: react 20');
    fireEvent.keyDown(plot, { key: 'Escape' });
    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('legend buttons hide a series from the readout', () => {
    render(<AreaChart series={series} label="Downloads" />);
    const react = screen.getByRole('button', { name: 'react' });
    fireEvent.click(react);
    expect(react.getAttribute('aria-pressed')).toBe('false');
    fireEvent.keyDown(screen.getByRole('group', { name: 'Downloads' }), { key: 'End' });
    expect(screen.getByRole('status').textContent).toBe('2026-01-03: vue 15');
  });

  it('shows the empty text with no points', () => {
    render(<AreaChart series={[]} label="Downloads" empty="Nothing yet" />);
    expect(screen.getByText('Nothing yet')).toBeTruthy();
  });
});

describe('BarChart', () => {
  it('draws one bar per slot and has no legend', () => {
    const { container } = render(<BarChart points={pts([1, 2, 3])} label="Releases" />);
    expect(container.querySelectorAll('rect')).toHaveLength(3);
    expect(screen.queryByRole('button')).toBeNull();
  });
});
