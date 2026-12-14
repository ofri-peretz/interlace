import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { InstallHero } from '@interlace/ui/patterns/install-hero';
import { TerminalReplay } from '@interlace/ui/patterns/terminal-replay';

const meta: Meta<typeof InstallHero> = {
  title: 'Blocks/InstallHero',
  component: InstallHero,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'The developer-tool hero: a headline of at most 12 words, one copyable install command, ' +
          'a docs link, and the product in action beside it. It does not animate in.',
      },
    },
  },
  args: {
    eyebrow: 'Interlace UI',
    headline: 'Components your agent can install and read',
    body: 'Copied into your tree, typed, and checked by the same locks as ours.',
    command: 'npx interlace-ui init',
    docsHref: '/docs',
  },
};
export default meta;
type Story = StoryObj<typeof InstallHero>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Copy install command' })).toBeVisible();
  },
};

export const WithTerminal: Story = {
  args: {
    visual: (
      <TerminalReplay
        title="~/app"
        steps={[
          { prompt: 'npx interlace-ui init', output: 'Wrote components.json' },
          { prompt: 'npx interlace-ui add @interlace/button', output: '+ components/ui/button.tsx' },
        ]}
      />
    ),
  },
};
