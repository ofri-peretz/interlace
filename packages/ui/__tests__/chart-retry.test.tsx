// ENG-18: a chart's error panel offers Retry only when onRetry is given.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Distribution } from '../src/charts/distribution.js';
import { MetricTable } from '../src/charts/metric-table.js';
import { NetworkGraph } from '../src/charts/network-graph.js';
import { RadialWeave } from '../src/charts/radial-weave.js';
import { TimeSeries } from '../src/charts/time-series.js';

afterEach(cleanup);

const charts: Array<[string, (onRetry?: () => void) => ReactElement]> = [
  ['Distribution', (onRetry) => <Distribution bins={[]} error="x" onRetry={onRetry} />],
  ['MetricTable', (onRetry) => <MetricTable rows={[]} caption="c" error="x" onRetry={onRetry} />],
  ['NetworkGraph', (onRetry) => <NetworkGraph nodes={[]} edges={[]} error="x" onRetry={onRetry} />],
  ['RadialWeave', (onRetry) => <RadialWeave points={[]} error="x" onRetry={onRetry} />],
  ['TimeSeries', (onRetry) => <TimeSeries points={[]} error="x" onRetry={onRetry} />],
];

describe.each(charts)('%s error panel', (_name, make) => {
  it('renders Retry wired to onRetry', () => {
    const onRetry = vi.fn();
    render(make(onRetry));
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('omits Retry without onRetry', () => {
    render(make());
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
  });
});
