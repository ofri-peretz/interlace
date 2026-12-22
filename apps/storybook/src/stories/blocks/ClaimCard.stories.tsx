import type { Meta, StoryObj } from '@storybook/react-vite';
import { Badge } from '@interlace/ui/badge';
import { Citation } from '@interlace/ui/patterns/citation';
import { ClaimCard } from '@interlace/ui/patterns/claim-card';

// Placeholder content: a made-up lint rule in a made-up linter, sources on
// example.com. The story shows the shape, not a claim about the world.
const SOURCES = [
  {
    publisher: 'Example Lint changelog',
    url: 'https://example.com/lint/changelog',
    kind: 'changelog',
    quote: 'The rule no longer reports a promise that already ends in catch.',
  },
  {
    publisher: 'Example Lint rule docs',
    url: 'https://example.com/lint/rules/no-floating-promises',
    kind: 'documentation',
    quote: 'A call followed by catch counts as handled since 3.0.',
  },
];

const meta = {
  title: 'Blocks/ClaimCard',
  component: ClaimCard,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'One claim, examined. A status row of badges, the claim quoted in serif, a short ' +
          'answer (which can carry `Citation` markers), collapsible sections for the evidence, ' +
          'and a footer. Every part is a slot. Sections are native `<details>`, so the card ' +
          'renders on the server and opens with no JavaScript.',
      },
    },
  },
  argTypes: {
    className: {
      control: 'text',
      description: 'Merged onto the `<article>`. Width belongs on a wrapper.',
      table: { category: 'Appearance', type: { summary: 'string' } },
    },
  },
  render: (args) => (
    <div className="max-w-prose">
      <ClaimCard {...args}>
        <ClaimCard.Status>
          <Badge variant="success">Reproduced twice</Badge>
          <Badge variant="outline">Checked on 3.0</Badge>
        </ClaimCard.Status>
        <ClaimCard.Claim>The rule reports promises that are already handled</ClaimCard.Claim>
        <ClaimCard.Answer>
          It did until 2.4, and{' '}
          <Citation sources={SOURCES} status="enough">
            3.0 fixed it.
          </Citation>
        </ClaimCard.Answer>
        <ClaimCard.Section title="Facts and sources" meta="2 of 2 fully sourced">
          <ol className="list-decimal space-y-2 ps-4">
            <li>2.3 reported calls that end in catch.</li>
            <li>3.0 counts those calls as handled.</li>
          </ol>
        </ClaimCard.Section>
        <ClaimCard.Section title="Who says this" meta="1">
          <p>An issue comment, quoted in full in the source.</p>
        </ClaimCard.Section>
        <ClaimCard.Section title="Where the record is contested" meta="0">
          <p>Nothing recorded.</p>
        </ClaimCard.Section>
        <ClaimCard.Section title="What this card does not claim">
          <p>It says nothing about promises handled in another function.</p>
        </ClaimCard.Section>
        <ClaimCard.Section title="What we could not verify" meta="0">
          <p>Nothing recorded.</p>
        </ClaimCard.Section>
        <ClaimCard.Footer>
          Card <code className="font-mono">handled-promises</code>
        </ClaimCard.Footer>
      </ClaimCard>
    </div>
  ),
} satisfies Meta<typeof ClaimCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const StillBeingChecked: Story = {
  render: () => (
    <div className="max-w-prose">
      <ClaimCard>
        <ClaimCard.Status>
          <Badge variant="outline">Still being checked</Badge>
          <Badge variant="warning">Short of sources</Badge>
        </ClaimCard.Status>
        <ClaimCard.Claim>The rule slows a full lint by half</ClaimCard.Claim>
        <ClaimCard.Answer>
          The record is thin.{' '}
          <Citation sources={SOURCES.slice(0, 1)} status="short" marker="underline">
            One run shows it
          </Citation>
          , and no second run confirms it yet.
        </ClaimCard.Answer>
        <ClaimCard.Section title="What we could not verify" meta="1" open>
          <p>The timing on a repository larger than 500 files.</p>
        </ClaimCard.Section>
      </ClaimCard>
    </div>
  ),
};
