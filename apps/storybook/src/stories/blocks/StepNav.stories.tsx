import type { Meta, StoryObj } from '@storybook/react-vite';
import { StepNav, type StepNavStep } from '@interlace/ui/patterns/step-nav';
import * as React from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';

const STEPS: StepNavStep[] = [
  { id: 'install', title: 'Install', status: 'complete' },
  { id: 'configure', title: 'Configure', status: 'skipped', optional: true },
  { id: 'verify', title: 'Verify', status: 'current' },
  { id: 'agent', title: 'Connect your agent', status: 'upcoming', optional: true },
];

const meta = {
  title: 'Blocks/StepNav',
  component: StepNav,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'Where the reader is in a setup flow: one row of steps that stacks on narrow screens. ' +
          'Each step says its state in words for assistive tech, the current one is `aria-current="step"`, ' +
          'and with `onStepChange` the steps already done or skipped become buttons that go back to them. ' +
          'Steps are data, so a product adds a step by adding an entry.',
      },
    },
  },
  args: { steps: STEPS, 'aria-label': 'Setup' },
} satisfies Meta<typeof StepNav>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const current = canvas.getByText('Verify').closest('li');
    await expect(current).toHaveAttribute('aria-current', 'step');
    await expect(canvas.queryAllByRole('button')).toHaveLength(0);
  },
};

export const GoBack: Story = {
  args: { onStepChange: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const buttons = canvas.getAllByRole('button');
    // Only the complete and skipped steps go back.
    await expect(buttons).toHaveLength(2);
    await userEvent.tab();
    await expect(buttons[0]).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(args.onStepChange).toHaveBeenCalledWith('install');
  },
};

export const Interactive: Story = {
  render: function Render(args) {
    const ids = STEPS.map((step) => step.id);
    const [at, setAt] = React.useState(2);
    const steps = STEPS.map((step, index) => ({
      ...step,
      status: index < at ? ('complete' as const) : index === at ? ('current' as const) : ('upcoming' as const),
    }));
    return (
      <div className="flex flex-col gap-4">
        <StepNav {...args} steps={steps} onStepChange={(id) => setAt(ids.indexOf(id))} />
        <button
          type="button"
          className="w-fit underline"
          onClick={() => setAt((value) => Math.min(value + 1, ids.length - 1))}
        >
          Next step
        </button>
      </div>
    );
  },
};
