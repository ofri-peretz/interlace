import type { Meta, StoryObj } from '@storybook/react-vite';
import { AreaChart, BarChart } from '@interlace/ui/charts/xy-chart';
import { withRtl } from '@/decorators';

import { COMPARING, RISING, TINY, WITH_GAPS } from './fixtures';

const day = (t: string) => t.slice(5, 10);

const meta: Meta<typeof AreaChart> = {
  title: 'Charts/XyChart',
  component: AreaChart,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'Area and bar charts over shared time slots. Hovering (or arrowing) a slot shows a ChartTooltip and says the same readout in a live region; the legend toggles each series. `null` is a gap, never zero.',
      },
    },
  },
  args: {
    label: 'Weekly downloads',
    formatTime: day,
    series: [
      { name: 'eslint-plugin-secure-coding', points: RISING },
      { name: 'eslint-plugin-pg', points: COMPARING },
    ],
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

export const Area: Story = {};

export const AreaWithGaps: Story = {
  args: { series: [{ name: 'Measured', points: WITH_GAPS }] },
};

export const AreaLog: Story = {
  args: {
    scale: 'log',
    series: [
      { name: 'Large', points: RISING },
      { name: 'Small', points: TINY },
    ],
  },
};

export const Loading: Story = { args: { loading: true } };

export const Empty: Story = { args: { series: [] } };

export const Bars: Story = {
  render: () => <BarChart label="Daily installs" points={RISING} formatTime={day} />,
};

export const BarsPartOfWhole: Story = {
  render: () => (
    <BarChart
      label="Installs, total and from CI"
      formatTime={day}
      highlight={RISING[7]!.t}
      series={[
        { name: 'Total', points: RISING },
        { name: 'From CI', points: COMPARING },
      ]}
    />
  ),
};

export const Rtl: Story = { decorators: [withRtl] };
