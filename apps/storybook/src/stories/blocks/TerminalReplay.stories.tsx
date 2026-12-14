import type { Meta, StoryObj } from '@storybook/react-vite';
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
      { prompt: 'npm run build', output: 'Compiled in 2.1s' },
    ],
  },
};
export default meta;
type Story = StoryObj<typeof TerminalReplay>;

export const Default: Story = {};
