import { PauseControl, usePause } from '@interlace/ui/effects/pause-control';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';

const meta: Meta<typeof PauseControl> = {
  title: 'Effects/PauseControl',
  component: PauseControl,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'The pause button for motion that never ends (WCAG 2.2.2). The looping backgrounds and RotatingText render it for you. Use it with `usePause` when you build your own endless effect.',
      },
    },
  },
  argTypes: {
    placement: {
      control: 'inline-radio',
      options: ['corner', 'inline'],
      table: { defaultValue: { summary: 'corner' } },
    },
    pauseLabel: { control: 'text', table: { defaultValue: { summary: 'Pause animation' } } },
    playLabel: { control: 'text', table: { defaultValue: { summary: 'Play animation' } } },
  },
  args: { placement: 'inline' },
  render: function Render(args) {
    const { control } = usePause();
    return <PauseControl {...args} {...control} />;
  },
};

export default meta;
type Story = StoryObj<typeof PauseControl>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Pause animation' }));
    await expect(canvas.getByRole('button', { name: 'Play animation' })).toBeInTheDocument();
  },
};
