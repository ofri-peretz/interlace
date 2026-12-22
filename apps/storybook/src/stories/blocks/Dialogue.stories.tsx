import type { Meta, StoryObj } from '@storybook/react-vite';
import { Dialogue } from '@interlace/ui/patterns/dialogue';
import { Citation } from '@interlace/ui/patterns/citation';

// Placeholder source: fictional publisher, example.com URL.
const SOURCE = [
  {
    publisher: 'Example Lint changelog',
    url: 'https://example.com/lint/changelog',
    quote: 'Off from 3 March, back on 14 April.',
  },
];

const meta = {
  title: 'Blocks/Dialogue',
  component: Dialogue,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'A written conversation: turns with a named speaker, the two sides on opposite edges. ' +
          'For sample exchanges, interview excerpts, or a worked example of a hard conversation. ' +
          'The speaker is always text, so nothing depends on position or colour. ' +
          '`speakers="inside"` sets each name as the first line of its bubble; `tone="inverse"` ' +
          'is the high-contrast bubble; `Dialogue.Suggestions` holds follow-up pills.',
      },
    },
  },
  argTypes: {
    speakers: {
      control: 'inline-radio',
      options: ['above', 'inside'],
      description: 'Where each turn names its speaker.',
      table: { category: 'Appearance', defaultValue: { summary: 'above' } },
    },
    className: {
      control: 'text',
      description: 'Merged onto the `<ol>`.',
      table: { category: 'Appearance', type: { summary: 'string' } },
    },
  },
  render: (args) => (
    <div className="max-w-prose">
      <Dialogue {...args}>
        <Dialogue.Turn speaker="Developer">Why was the rule off for so long?</Dialogue.Turn>
        <Dialogue.Turn speaker="Maintainer" side="end">
          It was six weeks. Here is the changelog we published.
        </Dialogue.Turn>
        <Dialogue.Turn speaker="Developer">My teammate said it was months.</Dialogue.Turn>
        <Dialogue.Turn speaker="Maintainer" side="end">
          It felt like months. Here is the release that removed it and the one that restored it.
        </Dialogue.Turn>
      </Dialogue>
    </div>
  ),
} satisfies Meta<typeof Dialogue>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** A chat-style transcript: names inside the bubbles, the answer in the inverse tone, a source chip in a bubble, and follow-ups. */
export const Transcript: Story = {
  args: { speakers: 'inside' },
  render: (args) => (
    <div className="max-w-prose space-y-4">
      <Dialogue {...args}>
        <Dialogue.Turn speaker="Teammate">Why was the rule off for so long?</Dialogue.Turn>
        <Dialogue.Turn speaker="You" side="end" tone="inverse">
          <Citation marker="chip" sources={SOURCE}>
            Six weeks, from March to April.
          </Citation>{' '}
          It felt longer because the workaround was slow.
        </Dialogue.Turn>
        <Dialogue.Turn speaker="Teammate">So who&apos;s right?</Dialogue.Turn>
        <Dialogue.Turn speaker="You" side="end" tone="inverse">
          The dates are in the changelog. How it felt is still argued.
        </Dialogue.Turn>
      </Dialogue>
      <Dialogue.Suggestions>
        <Dialogue.Suggestion href="#next">
          They might ask: &quot;Will it be switched off again?&quot;
        </Dialogue.Suggestion>
        <Dialogue.Suggestion href="#sources">See all 3 sources</Dialogue.Suggestion>
      </Dialogue.Suggestions>
    </div>
  ),
};
