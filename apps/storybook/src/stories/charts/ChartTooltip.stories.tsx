import type { Meta, StoryObj } from '@storybook/react-vite';
import { ChartTooltip } from '@interlace/ui/charts/chart-tooltip';

const meta: Meta<typeof ChartTooltip> = {
  title: 'Charts/ChartTooltip',
  component: ChartTooltip,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'The floating readout over a plot. `x` is a percent of the plot width; past 50 the box flips to the left of the crosshair so it never runs off the edge. It is `aria-hidden`: the owning chart announces the same words.',
      },
    },
  },
  // The tooltip is absolutely positioned, so it needs a plot-sized parent.
  decorators: [
    (Story) => (
      <div className="relative h-40 w-full rounded-md border">
        <Story />
      </div>
    ),
  ],
  args: {
    x: 20,
    title: 'Jul 8',
    rows: [
      { key: 'a', label: 'eslint-plugin-secure-coding', value: '1,611', swatch: 'bg-chart-1' },
      { key: 'b', label: 'eslint-plugin-pg', value: '1,180', swatch: 'bg-chart-2' },
    ],
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

export const LeftOfMiddle: Story = {};

/** Past the middle it flips left — the case that used to overflow the plot. */
export const RightEdge: Story = { args: { x: 95 } };

export const NoSwatch: Story = {
  args: { rows: [{ key: 'a', label: 'Requests', value: '12.4k' }] },
};
