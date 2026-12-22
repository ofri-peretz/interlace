import type { Meta, StoryObj } from '@storybook/react-vite';
import { Timeline } from '@interlace/ui/patterns/timeline';

// Placeholder record: the releases of a fictional lint rule.
const EVENTS = [
  {
    date: '1.0',
    title: 'Rule ships',
    quote: 'Reports a promise nobody awaits.',
    source: 'Release notes',
  },
  {
    date: '1.4',
    title: 'Autofix added',
    quote: 'Adds the missing await when the function is async.',
    source: 'Changelog',
  },
  {
    date: '2.0',
    title: 'On by default',
    quote: 'Moves into the recommended preset.',
    source: 'Migration guide',
  },
  {
    date: '2.3',
    title: 'False positives',
    quote: 'Reports calls that already end in catch.',
    source: 'Issue tracker',
  },
  {
    date: '2.4',
    title: 'Rolled back',
    quote: 'Off by default until the fix lands.',
    source: 'Changelog',
    marker: 'accent' as const,
  },
  {
    date: '3.0',
    title: 'Back on',
    quote: 'Handled promises are no longer reported.',
    source: 'Release notes',
  },
];

const meta = {
  title: 'Blocks/Timeline',
  component: Timeline,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'A short record in date order: date, title, what was said, and where it comes from. ' +
          'Side by side once the timeline itself is 48rem wide, stacked below that, so it is right in a ' +
          'narrow column too. Each column is at least 13rem: more events than fit wrap onto a second row with its own rule. `marker="accent"` fills one dot; say in words why that event stands out. ' +
          'For many dated items with filters, use TimelineMap.',
      },
    },
  },
  argTypes: {
    orientation: {
      control: 'inline-radio',
      options: ['responsive', 'vertical'],
      description: 'Rows in a wide column, or always stacked.',
      table: {
        category: 'Appearance',
        defaultValue: { summary: 'responsive' },
      },
    },
  },
  render: (args) => (
    <Timeline aria-label="The rule, release by release" {...args}>
      {EVENTS.map(({ date, title, quote, source, marker }) => (
        <Timeline.Item key={date} date={date} title={title} source={source} marker={marker}>
          <q>{quote}</q>
        </Timeline.Item>
      ))}
    </Timeline>
  ),
} satisfies Meta<typeof Timeline>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Wide: rows of columns at least 13rem wide, each row on its own rule. Narrow the canvas to see it stack. */
export const Default: Story = {};

/** A 64rem column, as on a typical article page: six events sit four and two, never six cramped strips. */
export const InAContentColumn: Story = {
  render: (args) => (
    <div className="max-w-(--container-content)">
      <Timeline aria-label="The rule, release by release" {...args}>
        {EVENTS.map(({ date, title, quote, source, marker }) => (
          <Timeline.Item key={date} date={date} title={title} source={source} marker={marker}>
            <q>{quote}</q>
          </Timeline.Item>
        ))}
      </Timeline>
    </div>
  ),
};

/** The same record in a narrow column: it stacks because its own width is small, whatever the viewport. */
export const InANarrowColumn: Story = {
  render: (args) => (
    <div className="max-w-prose">
      <Timeline aria-label="The rule, release by release" {...args}>
        {EVENTS.slice(2).map(({ date, title, quote, source, marker }) => (
          <Timeline.Item key={date} date={date} title={title} source={source} marker={marker}>
            <q>{quote}</q>
          </Timeline.Item>
        ))}
      </Timeline>
    </div>
  ),
};
