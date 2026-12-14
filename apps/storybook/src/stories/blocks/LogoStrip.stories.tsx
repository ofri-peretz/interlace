import type { Meta, StoryObj } from '@storybook/react-vite';
import { LogoStrip } from '@interlace/ui/patterns/logo-strip';

const mark = (d: string) => (
  <svg viewBox="0 0 24 24" fill="currentColor">
    <path d={d} />
  </svg>
);

const meta: Meta<typeof LogoStrip> = {
  title: 'Blocks/LogoStrip',
  component: LogoStrip,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'The row of customer or integration logos under a hero. Static, with no marquee; every logo has a name.',
      },
    },
  },
  args: {
    logos: [
      { name: 'Northwind', mark: mark('M3 3h18v18H3z') },
      { name: 'Globex', mark: mark('M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z'), href: '#' },
      { name: 'Initech', mark: mark('M12 2 22 22H2z') },
      { name: 'Umbrella', mark: mark('M2 12h20v4H2z') },
    ],
  },
};
export default meta;
type Story = StoryObj<typeof LogoStrip>;

export const Default: Story = {};
