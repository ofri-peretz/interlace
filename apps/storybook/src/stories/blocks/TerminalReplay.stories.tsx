import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { TerminalReplay } from '@interlace/ui/patterns/terminal-replay';

const meta: Meta<typeof TerminalReplay> = {
  title: 'Blocks/TerminalReplay',
  component: TerminalReplay,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'A scripted terminal session that plays one command at a time, with a Pause control. ' +
          'Each step enters in 150ms; under reduced motion the whole transcript shows at once.',
      },
    },
  },
  args: {
    title: '~/app',
    stepDelay: 900,
    steps: [
      { prompt: 'npx interlace-ui init', output: 'Wrote components.json' },
      { prompt: 'npx interlace-ui add @interlace/button', output: '+ components/ui/button.tsx' },
      { prompt: 'npm run build', output: 'Compiled in 2.1s', exitCode: 0 },
    ],
  },
};
export default meta;
type Story = StoryObj<typeof TerminalReplay>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    // Under reduced motion the whole transcript shows at once and there is no control.
    if (canvasElement.querySelector('[data-state="done"]')) {
      await expect(canvas.queryByRole('button')).toBeNull();
      return;
    }
    const pause = canvas.getByRole('button', { name: 'Pause' });
    await userEvent.click(pause);
    await expect(pause).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(pause);
    await expect(pause).toHaveAttribute('aria-pressed', 'false');
  },
};

/** A failing command says so in words as well as colour. */
export const ExitStatus: Story = {
  args: {
    title: '~/app',
    steps: [
      { prompt: 'npx eslint .', output: 'src/validate.ts:2  no-eval', exitCode: 1 },
      { prompt: 'npx eslint . --fix', output: '1 problem fixed', exitCode: 0 },
    ],
  },
};
