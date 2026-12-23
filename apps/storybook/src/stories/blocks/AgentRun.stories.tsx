import type { Meta, StoryObj } from '@storybook/react-vite';
import * as React from 'react';
import { expect, userEvent, within } from 'storybook/test';
import { AgentRun } from '@interlace/ui/patterns/agent-run';
import { Button } from '@interlace/ui/primitives/button';

const meta: Meta<typeof AgentRun> = {
  title: 'Blocks/AgentRun',
  component: AgentRun,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'A coding agent at work: one line per step, a live status line and the size of each edit. ' +
          'Status is said in words and by icon shape, and only the status line is announced.',
      },
    },
  },
  args: { 'aria-label': 'Fix cart rounding' },
};
export default meta;
type Story = StoryObj<typeof AgentRun>;

/** All four statuses, with the run in progress. */
export const Running: Story = {
  render: (args) => (
    <AgentRun {...args}>
      <AgentRun.Step status="done">Read src/cart/total.ts</AgentRun.Step>
      <AgentRun.Step status="failed">Run the cart tests: 1 failed</AgentRun.Step>
      <AgentRun.Step status="running">
        Edit src/cart/total.ts <AgentRun.Diff added={9} removed={3} />
      </AgentRun.Step>
      <AgentRun.Step status="queued">Run the cart tests again</AgentRun.Step>
      <AgentRun.Status status="running">12s</AgentRun.Status>
    </AgentRun>
  ),
};

export const Done: Story = {
  render: (args) => (
    <AgentRun {...args}>
      <AgentRun.Step status="done">
        Edit src/cart/total.ts <AgentRun.Diff added={9} removed={3} />
      </AgentRun.Step>
      <AgentRun.Step status="done">Run the cart tests: 14 passed</AgentRun.Step>
      <AgentRun.Status status="done">31s</AgentRun.Status>
    </AgentRun>
  ),
};

export const Failed: Story = {
  render: (args) => (
    <AgentRun {...args}>
      <AgentRun.Step status="done">Read src/cart/total.ts</AgentRun.Step>
      <AgentRun.Step status="failed">Run the cart tests: 1 failed</AgentRun.Step>
      <AgentRun.Status status="failed">18s</AgentRun.Status>
    </AgentRun>
  ),
};

export const Queued: Story = {
  render: (args) => (
    <AgentRun {...args}>
      <AgentRun.Step status="queued">Read src/cart/total.ts</AgentRun.Step>
      <AgentRun.Status status="queued" />
    </AgentRun>
  ),
};

const STEPS = ['Read src/cart/total.ts', 'Edit src/cart/total.ts', 'Run the cart tests'];

function StepByStep(props: React.ComponentProps<typeof AgentRun>) {
  const [count, setCount] = React.useState(1);
  const done = count === STEPS.length;
  return (
    <div className="flex flex-col items-start gap-4">
      <AgentRun {...props}>
        {STEPS.slice(0, count).map((step) => (
          <AgentRun.Step key={step} status="done">
            {step}
          </AgentRun.Step>
        ))}
        <AgentRun.Status status={done ? 'done' : 'running'} />
      </AgentRun>
      <Button disabled={done} onClick={() => setCount((c) => c + 1)}>
        Next step
      </Button>
    </div>
  );
}

/** A step that arrives while the run is on the page fades in, and the status line announces the end. */
export const Arriving: Story = {
  render: (args) => <StepByStep {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const live = canvasElement.querySelector('[aria-live="polite"]');
    await expect(live).toHaveTextContent('Running');
    const next = canvas.getByRole('button', { name: 'Next step' });
    await userEvent.click(next);
    await userEvent.click(next);
    await expect(canvas.getAllByRole('listitem')).toHaveLength(4);
    await expect(live).toHaveTextContent('Done');
  },
};
