import type { Meta, StoryObj } from '@storybook/react-vite';
import { DashboardTemplate, MIN_VIEWPORT } from '@interlace/ui/templates/dashboard-template';
import { Button } from '@interlace/ui/button';
import { BrandLogo } from '@interlace/ui/patterns/brand-logo';
import { UpdateFeed } from '@interlace/ui/patterns/update-feed';
import { withRtl } from '@/decorators';

const meta: Meta<typeof DashboardTemplate> = {
  title: 'Templates/DashboardTemplate',
  component: DashboardTemplate,
  tags: ['autodocs'],
  parameters: {
    // Not built below this width: the nightly VRT skips narrower breakpoints.
    minViewport: MIN_VIEWPORT,
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'Logged-in application shell — topbar, persistent left nav, main content region. Below 480px the sidebar collapses and the consumer is expected to wire a Sheet drawer behind a hamburger. Use `SettingsTemplate` when the left rail selects sections of one page rather than routes of an app.',
      },
    },
  },
  argTypes: {
    topbar: {
      control: 'object',
      description: 'Props forwarded to Topbar.',
      table: { category: 'Data' },
    },
    sidebar: {
      control: false,
      description: 'Persistent left nav. Hidden below the 480px min viewport.',
      table: { category: 'Slots', type: { summary: 'ReactNode' } },
    },
    header: {
      control: false,
      description: 'Optional page header above the content region.',
      table: { category: 'Slots', type: { summary: 'ReactNode' } },
    },
    children: {
      control: false,
      description: 'Main content region.',
      table: { category: 'Slots', type: { summary: 'ReactNode' } },
    },
  },
};

export default meta;
type Story = StoryObj<typeof DashboardTemplate>;

const logo = (
  <a href="/">
    <BrandLogo />
  </a>
);

const sampleSidebar = (
  <nav className="p-6 text-sm">
    <ul className="flex flex-col gap-2 text-muted-foreground">
      <li>
        <a
          href="/"
          aria-current="page"
          className="hover:text-foreground block rounded-lg px-4 py-2"
        >
          Overview
        </a>
      </li>
      <li>
        <a href="/repositories" className="hover:text-foreground block rounded-lg px-4 py-2">
          Repositories
        </a>
      </li>
      <li>
        <a href="/rules" className="hover:text-foreground block rounded-lg px-4 py-2">
          Rules
        </a>
      </li>
      <li>
        <a href="/settings" className="hover:text-foreground block rounded-lg px-4 py-2">
          Settings
        </a>
      </li>
    </ul>
  </nav>
);

const sampleHeader = (
  <div className="flex items-center justify-between">
    <div>
      <h1 className="text-h2 font-semibold tracking-heading">Overview</h1>
      <p className="text-muted-foreground text-sm mt-2">4 repositories checked on every push.</p>
    </div>
    <Button>Add repository</Button>
  </div>
);

export const Default: Story = {
  args: {
    topbar: { logo },
    sidebar: sampleSidebar,
    header: sampleHeader,
    children: (
      <div className="flex flex-col gap-10">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {[
            ['Open findings', '7'],
            ['Fixed this week', '23'],
            ['Checks passing', '4 of 4'],
          ].map(([label, value]) => (
            <div key={label} className="border-border bg-card rounded-xl border p-6">
              <div className="text-muted-foreground text-sm">{label}</div>
              <div className="text-h2 font-semibold mt-2">{value}</div>
            </div>
          ))}
        </div>
        <UpdateFeed
          data-testid="dashboard-activity"
          entries={[
            {
              id: '3',
              date: '2026-12-21',
              kind: 'Fixed',
              title: 'no-eval in src/validate.ts',
              description: 'web-app, closed by commit 4f1c2ab',
            },
            {
              id: '2',
              date: '2026-12-21',
              kind: 'Finding',
              title: 'detect-non-literal-regexp in lib/search.ts',
              description: 'api-server, 1 line',
            },
            {
              id: '1',
              date: '2026-12-20',
              kind: 'Release',
              title: 'Rules updated to v3.2.0',
              description: '14 new rules, 2 of them on by default',
            },
          ]}
        />
      </div>
    ),
  },
};

export const Dark: Story = { ...Default, globals: { theme: 'dark' } };
export const RTL: Story = { ...Default, decorators: [withRtl] };

/**
 * PageSkeleton — the page-level loading state a consumer renders from
 * `loading.tsx` while the whole route is in flight. Shapes mirror the
 * real layout so the swap costs no layout shift (R23).
 */
export const PageSkeleton: Story = {
  render: () => <DashboardTemplate.Skeleton />,
};
