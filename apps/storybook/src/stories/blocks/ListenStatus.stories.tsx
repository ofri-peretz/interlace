import type { Meta, StoryObj } from '@storybook/react-vite';
import { ListenStatus } from '@interlace/ui/patterns/listen-status';
import { Spinner } from '@interlace/ui/spinner';
import { expect, within } from 'storybook/test';

const meta = {
  title: 'Blocks/ListenStatus',
  component: ListenStatus,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'A setup step that waits for something to arrive: the first event, the first call from an agent. ' +
          'It is a polite live region, so the change from waiting to received is heard. ' +
          'The waiting dot pings once a second, and only when motion is allowed.',
      },
    },
  },
  argTypes: {
    status: { control: 'inline-radio', options: ['waiting', 'received', 'error'] },
  },
  args: { status: 'waiting', children: 'Waiting for the first event' },
} satisfies Meta<typeof ListenStatus>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Waiting: Story = {
  play: async ({ canvasElement }) => {
    const status = within(canvasElement).getByRole('status');
    await expect(status).toHaveAttribute('aria-live', 'polite');
    await expect(status).toHaveAttribute('data-status', 'waiting');
  },
};

export const Received: Story = {
  args: { status: 'received', children: 'First event received', detail: 'A scan ran a moment ago.' },
};

export const Failed: Story = {
  args: {
    status: 'error',
    children: 'Nothing arrived',
    detail: 'Check that the workflow file is on the default branch, then run it again.',
  },
};

export const CustomIndicator: Story = {
  args: { indicator: <Spinner size="sm" decorative /> },
};
