import type { Meta, StoryObj } from '@storybook/react-vite';
import { MetricBand } from '@interlace/ui/patterns/metric-band';

const meta: Meta<typeof MetricBand> = {
  title: 'Blocks/MetricBand',
  component: MetricBand,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'A band of headline numbers between landing sections, built on StatGroup with hairline stats. Numbers do not count up.',
      },
    },
  },
  args: {
    heading: 'By the numbers',
    metrics: [
      { value: '40%', label: 'fewer incidents', footnote: 'Q3, 12 teams' },
      { value: '2.1s', label: 'median build' },
      { value: '120k', label: 'weekly installs' },
    ],
  },
};
export default meta;
type Story = StoryObj<typeof MetricBand>;

export const Default: Story = {};
