import type { Meta, StoryObj } from '@storybook/react-vite';
import { StatusTemplate } from '@interlace/ui/templates/status-template';
import { withRtl } from '@/decorators';

const meta: Meta<typeof StatusTemplate> = {
  title: 'Templates/StatusTemplate',
  component: StatusTemplate,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'Public status page: overall summary, monitored components and incident history. Presentational — the app fetches its own probe data and passes it in.',
      },
    },
  },
  argTypes: {
    components: {
      control: 'object',
      description: 'Monitored components in display order.',
      table: { category: 'Content' },
    },
    incidents: {
      control: 'object',
      description: 'Incident history, newest first.',
      table: { category: 'Content' },
    },
    footer: {
      control: false,
      description: 'Data source, last check time, links.',
      table: { category: 'Slots', type: { summary: 'ReactNode' } },
    },
  },
};

export default meta;
type Story = StoryObj<typeof StatusTemplate>;

const components = [
  { id: 'site', name: 'Website', operational: true, since: '2026-12-01T00:00:00Z' },
  { id: 'api', name: 'API', operational: true, since: '2026-12-10T08:30:00Z' },
  { id: 'billing', name: 'Billing', operational: true, since: '2026-12-01T00:00:00Z' },
];

export const Default: Story = {
  args: {
    description: 'Checked every 15 minutes.',
    components,
    incidents: [
      {
        id: '1',
        componentId: 'api',
        started: '2026-12-10T08:00:00Z',
        resolved: '2026-12-10T08:30:00Z',
        detail: 'HTTP 502 from the origin',
      },
    ],
    footer: 'Last checked 2026-12-17 12:00 UTC',
  },
};

export const Degraded: Story = {
  args: {
    ...Default.args,
    components: components.map((c) =>
      c.id === 'billing' ? { ...c, operational: false, since: '2026-12-17T11:45:00Z' } : c,
    ),
    incidents: [
      {
        id: '2',
        componentId: 'billing',
        started: '2026-12-17T11:45:00Z',
        detail: 'Timed out after 10s',
      },
      ...(Default.args?.incidents ?? []),
    ],
  },
};

export const Empty: Story = { args: { components, footer: 'Last checked 2026-12-17 12:00 UTC' } };

export const Loading: Story = { render: () => <StatusTemplate.Skeleton /> };

export const Dark: Story = { ...Degraded, globals: { theme: 'dark' } };
export const RTL: Story = { ...Default, decorators: [withRtl] };
