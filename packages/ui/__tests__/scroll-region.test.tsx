/**
 * A box that scrolls sideways must hold its own invisible text and be reachable by keyboard.
 *
 * `sr-only` text is absolutely positioned: with no positioned ancestor it escapes
 * `overflow-x-auto` and widens the PAGE (MetricTable, 336px on a phone). jsdom has no
 * layout, so the measured half of this check is the phone pass in
 * `apps/storybook/.storybook/test-runner.ts`.
 */
import * as React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { DotPlot } from '../src/charts/dot-plot.js';
import { MetricTable } from '../src/charts/metric-table.js';
import { SeatChart } from '../src/charts/seat-chart.js';
import { SeriesTable } from '../src/charts/series-table.js';
import { ShareChart } from '../src/charts/share-chart.js';

afterEach(cleanup);

const points = [
  { t: '2026-07-01', v: 1 },
  { t: '2026-07-02', v: 2 },
];
const series = [{ key: 'a', label: 'A' }];
const dots = [{ id: 'a', label: 'A' }];
const rows = [{ label: 'Row', values: { a: 1 } }];

const TABLES: [string, React.ReactElement][] = [
  ['MetricTable', <MetricTable caption="Named" rows={[{ key: 'a', label: 'A', points }]} />],
  ['SeriesTable', <SeriesTable caption="Named" hidden={false} series={[{ label: 'A', points }]} />],
  ['DotPlot', <DotPlot label="Named" showTable series={dots} rows={rows} />],
  ['SeatChart', <SeatChart label="Named" showTable groups={[{ label: 'A', seats: 3 }]} />],
  ['ShareChart', <ShareChart label="Named" showTable categories={series} rows={rows} />],
];

describe('tables that scroll sideways', () => {
  it.each(TABLES)('%s is a named, focusable region that contains its sr-only text', (_, table) => {
    render(table);
    const region = screen.getByRole('region', { name: /Named/ });
    expect(region.tabIndex).toBe(0);
    expect([...region.classList]).toEqual(expect.arrayContaining(['relative', 'overflow-x-auto']));
    expect(region.contains(screen.getByRole('table'))).toBe(true);
  });

  it('adds no Tab stop for a table only screen readers see', () => {
    const { container } = render(<SeriesTable caption="Named" series={[{ label: 'A', points }]} />);
    expect(container.querySelector('[tabindex]')).toBeNull();
    expect(screen.queryByRole('region')).toBeNull();
  });
});
