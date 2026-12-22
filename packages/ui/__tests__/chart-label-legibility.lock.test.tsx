/**
 * Chart labels a phone can read.
 *
 * SVG text scales with the `viewBox`: at 390px a 12px label inside a 900-unit
 * plot paints at about 5px. And labels placed at each line's end height land
 * on top of each other whenever two lines end close together.
 */
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { Distribution } from '../src/charts/distribution.js';
import type { Point } from '../src/charts/scale.js';
import { TimeSeries } from '../src/charts/time-series.js';
import { StrandField } from '../src/effects/strand-field.js';

afterEach(cleanup);

const series = (...values: number[]): Point[] =>
  values.map((v, i) => ({ t: `2026-08-${String(i + 1).padStart(2, '0')}`, v }));

const CHARTS = {
  'time-series': (height?: number) => (
    <TimeSeries points={series(100, 200, 400)} label="downloads" height={height} />
  ),
  distribution: (height?: number) => (
    <Distribution
      bins={[
        { label: 'Mon', v: 100 },
        { label: 'Tue', v: 400 },
      ]}
      label="downloads"
      height={height}
    />
  ),
};

describe.each(Object.entries(CHARTS))('%s y labels', (slot, chart) => {
  const ticks = (root: HTMLElement) => [
    ...root.querySelectorAll<HTMLElement>(`[data-slot="${slot}-y-tick"]`),
  ];

  it('are HTML at a fixed size, never text inside the scaled plot', () => {
    const { container } = render(chart());
    expect(container.querySelector(`[data-slot="${slot}-plot"] text`)).toBeNull();
    expect(ticks(container)).toHaveLength(4);
    expect(ticks(container).at(-1)!.textContent).toBe('400');
  });

  it('sit at the height of their gridline', () => {
    const { container } = render(chart());
    const lines = [...container.querySelectorAll('.stroke-viz-grid')];
    expect(ticks(container)).toHaveLength(lines.length);
    ticks(container).forEach((tick, i) =>
      expect(Number.parseFloat(tick.style.top)).toBeCloseTo(
        (Number(lines[i].getAttribute('y1')) / 220) * 100,
      ),
    );
  });

  it('keep only the ends when a short plot is also narrow', () => {
    const hidden = (root: HTMLElement) => ticks(root).map((t) => t.className.includes('hidden'));
    expect(hidden(render(chart()).container)).toEqual([false, false, false, false]);
    cleanup();
    expect(hidden(render(chart(120)).container)).toEqual([false, true, true, false]);
  });
});

it('middle x labels hide by the width of the chart, not of the window', () => {
  const days = series(...Array.from({ length: 24 }, (_, i) => i + 1));
  const { container } = render(
    <>
      <TimeSeries points={days} label="downloads" />
      <Distribution bins={days.map((d) => ({ label: d.t, v: d.v }))} label="downloads" />
    </>,
  );
  for (const slot of ['time-series-axis', 'distribution-axis']) {
    const axis = container.querySelector(`[data-slot="${slot}"]`)!;
    expect(axis.querySelectorAll('[class~="@md:inline"]').length).toBeGreaterThan(0);
  }
});

describe('strand labels', () => {
  it('stay readable when another strand is active', () => {
    const { container } = render(
      <StrandField
        data-testid="f"
        activeIds={['a']}
        series={[
          { id: 'a', label: 'a', points: series(1, 2) },
          { id: 'b', label: 'b', points: series(2, 1) },
        ]}
      />,
    );
    const [on, off] = container.querySelectorAll('[data-slot="strand-field-label"]');
    expect(on.className).toContain('text-foreground');
    expect(off.closest('[class*="opacity-"]')).toBeNull();
  });

  it('start past the end of the strands, never on top of them', () => {
    const { container } = render(
      <StrandField
        data-testid="f"
        series={[
          { id: 'a', label: 'a', points: series(1, 2) },
          { id: 'b', label: 'b', points: series(2, 1) },
        ]}
      />,
    );
    for (const label of container.querySelectorAll('[data-slot="strand-field-label"]'))
      expect(label.className).toContain('start-full');
  });

  /** Painted centre in px at the default height, where one unit is one px. */
  const centres = (root: HTMLElement) =>
    [...root.querySelectorAll<HTMLElement>('[data-slot="strand-field-label"]')].map(
      (l) =>
        Number.parseFloat(l.style.top) * 1.6 +
        Number(/([-\d.]+)px/.exec(l.style.transform)?.[1] ?? 0),
    );

  it.each([
    ['top', [1, 2, 9]],
    ['bottom', [9, 2, 1]],
  ])('keep a line of space when every strand ends at the %s', (_, values) => {
    for (const woven of [false, true]) {
      const { container } = render(
        <StrandField
          data-testid="f"
          woven={woven}
          series={Array.from({ length: 7 }, (_, i) => ({
            id: `s${i}`,
            label: `s${i}`,
            points: series(...values),
          }))}
        />,
      );
      const sorted = centres(container).sort((a, b) => a - b);
      sorted.slice(1).forEach((y, i) => expect(y - sorted[i]).toBeGreaterThanOrEqual(15.99));
      expect(sorted[0]).toBeGreaterThanOrEqual(-16);
      expect(sorted.at(-1)!).toBeLessThanOrEqual(160);
      cleanup();
    }
  });
});
