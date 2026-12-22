/**
 * Chart locks: marks a reader cannot place, and decoration that gets in the
 * way of the words. Each case failed before its fix.
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { Distribution } from '../src/charts/distribution.js';
import { DotPlot } from '../src/charts/dot-plot.js';
import { NetworkGraph } from '../src/charts/network-graph.js';
import { TimeSeries } from '../src/charts/time-series.js';
import { HeroStrand } from '../src/effects/hero-strand.js';
import { StrandField } from '../src/effects/strand-field.js';

afterEach(cleanup);

const slot = (name: string) => [...document.querySelectorAll(`[data-slot="${name}"]`)];
const DAYS = [
  { t: '2026-06-01', v: 1240 },
  { t: '2026-06-02', v: 2205 },
];

describe('the scale under the plot says what it is', () => {
  // Two bare numbers, one at each edge, read as the first and last value.
  it('TimeSeries', () => {
    render(<TimeSeries label="Reads" points={DAYS} />);
    expect(slot('time-series-readout')[0].textContent).toBe('Axis 1,240 to 2,205');
  });

  it('Distribution', () => {
    render(
      <Distribution
        label="Reads"
        bins={[
          { label: 'Mon', v: 12 },
          { label: 'Tue', v: 84 },
        ]}
      />,
    );
    expect(slot('distribution-readout')[0].textContent).toBe('Axis 0 to 84');
  });
});

it('DotPlot dims the legend mark of a series whose dots are dimmed, and never its text', () => {
  render(
    <DotPlot
      label="Trust"
      series={[
        { id: 'a', label: 'Year one' },
        { id: 'b', label: 'Year two' },
      ]}
      rows={[{ label: 'Under 30', values: { a: 0.4, b: 0.6 } }]}
    />,
  );
  const [first, second] = slot('dot-plot-legend-item');
  const faded = (item: Element) =>
    /(^|\s)opacity-25(\s|$)/.test(item.querySelector('svg')!.getAttribute('class')!);
  expect([faded(first), faded(second)]).toEqual([false, false]);
  fireEvent.focus(first);
  expect([faded(first), faded(second)]).toEqual([false, true]);
  expect(second.className).not.toContain('opacity');
  expect(second.querySelector('span')!.className).not.toContain('opacity');
});

it('Distribution pins its last label inward with justify-end, which text-end cannot do', () => {
  render(<Distribution bins={['00:00', '01:00', '02:00'].map((label) => ({ label, v: 1 }))} />);
  expect(slot('distribution-axis')[0].lastElementChild!.className).toContain('justify-end');
});

it('NetworkGraph draws a resting edge at a whole pixel at any width', () => {
  render(
    <NetworkGraph
      nodes={[
        { id: 'a', weight: 2 },
        { id: 'b', weight: 1 },
      ]}
      edges={[{ from: 'a', to: 'b', weight: 1 }]}
    />,
  );
  const edge = document.querySelector('line')!;
  expect(Number(edge.getAttribute('stroke-width'))).toBeGreaterThanOrEqual(1);
  expect(edge.getAttribute('vector-effect')).toBe('non-scaling-stroke');
});

it('HeroStrand keeps to a band as tall as its own viewBox, so it neither thickens nor crosses the copy', () => {
  render(<HeroStrand data-testid="s" />);
  const svg = screen.getByTestId('s');
  // h-24 is 96px: a vertical scale of exactly 1.
  expect(svg.getAttribute('viewBox')).toBe('0 0 1200 96');
  expect(svg.getAttribute('class')).toMatch(/(^|\s)h-24(\s|$)/);
  expect(svg.getAttribute('class')).toMatch(/(^|\s)bottom-0(\s|$)/);
});

it('StrandField insets its planes, so the tilt does not push a strand past the clip', () => {
  render(<StrandField data-testid="f" series={[{ id: 'a', label: 'A', points: DAYS }]} />);
  expect(slot('strand-field-plane')[0].className).toMatch(/(^|\s)start-1\/12 end-28(\s|$)/);
});
