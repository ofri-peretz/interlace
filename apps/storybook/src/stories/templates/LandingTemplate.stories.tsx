import type { Meta, StoryObj } from '@storybook/react-vite';
import { LandingTemplate } from '@interlace/ui/templates/landing-template';
import { Hero } from '@interlace/ui/patterns/hero';
import { FeatureGrid } from '@interlace/ui/patterns/feature-grid';
import { CTASection } from '@interlace/ui/patterns/cta-section';
import { Button } from '@interlace/ui/button';
import { Container } from '@interlace/ui/container';
import { Shield, Zap, Heart } from 'lucide-react';
import { BrandLogo } from '@interlace/ui/patterns/brand-logo';
import { TerminalReplay } from '@interlace/ui/patterns/terminal-replay';
import { withRtl } from '@/decorators';

const meta: Meta<typeof LandingTemplate> = {
  title: 'Templates/LandingTemplate',
  component: LandingTemplate,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'Marketing landing page. Topbar and footer are required; every section between them (features, testimonials, pricing, FAQ, CTA) is optional and streams inside its own SectionBoundary. Omitted sections render nothing at all rather than an empty band, so the same template covers a one-screen teaser and a full sales page.',
      },
    },
  },
  argTypes: {
    topbar: {
      control: 'object',
      description: 'Required. Props forwarded to Topbar.',
      table: { category: 'Data' },
    },
    hero: {
      control: false,
      description: 'Required. The hero band — normally a Hero block.',
      table: { category: 'Slots', type: { summary: 'ReactNode' } },
    },
    features: {
      control: false,
      description: 'Optional FeatureGrid band. Omit and nothing renders.',
      table: { category: 'Slots', type: { summary: 'ReactNode' } },
    },
    testimonials: {
      control: false,
      description: 'Optional social-proof band.',
      table: { category: 'Slots', type: { summary: 'ReactNode' } },
    },
    pricing: {
      control: false,
      description: 'Optional PricingTable band.',
      table: { category: 'Slots', type: { summary: 'ReactNode' } },
    },
    faq: {
      control: false,
      description: 'Optional FAQ band.',
      table: { category: 'Slots', type: { summary: 'ReactNode' } },
    },
    cta: {
      control: false,
      description: 'Closing CTASection band.',
      table: { category: 'Slots', type: { summary: 'ReactNode' } },
    },
    footer: {
      control: 'object',
      description: 'Required. Props forwarded to Footer.',
      table: { category: 'Data' },
    },
  },
};

export default meta;
type Story = StoryObj<typeof LandingTemplate>;

const logo = (
  <a href="/">
    <BrandLogo />
  </a>
);

export const Default: Story = {
  args: {
    topbar: {
      logo,
      links: [
        { href: '/docs', label: 'Docs' },
        { href: '/pricing', label: 'Pricing' },
        { href: '/blog', label: 'Blog' },
      ],
      actions: <Button size="sm">Get started</Button>,
    },
    hero: (
      <Container size="content">
        <Hero
          eyebrow="Open source · MIT"
          headline="Catch it in the editor, not in review"
          body="Lint rules that name the bug, point at the line and hand you the fix. No account, no server, no config to babysit."
          actions={
            <>
              <Button size="lg">Get started</Button>
              <Button variant="outline" size="lg">
                Read the docs
              </Button>
            </>
          }
          media={
            <TerminalReplay
              data-testid="landing-terminal"
              title="~/app"
              steps={[
                { prompt: 'npx eslint .', output: 'src/validate.ts:2  no-eval', exitCode: 1 },
                { prompt: 'npx eslint . --fix', output: '1 problem fixed', exitCode: 0 },
              ]}
            />
          }
        />
      </Container>
    ),
    features: (
      <FeatureGrid
        title="Built to be checked"
        features={[
          {
            icon: <Shield className="size-6" />,
            title: 'Explains itself',
            description: 'Every report links the rule, the CWE and a fixed example.',
          },
          {
            icon: <Zap className="size-6" />,
            title: 'Fast',
            description: 'Runs where your linter already runs, on changed files only.',
          },
          {
            icon: <Heart className="size-6" />,
            title: 'Open',
            description: 'MIT licensed, with the benchmark in the repo.',
          },
        ]}
      />
    ),
    cta: (
      <CTASection
        title="Run it on your repo"
        description="One dev dependency. Remove it with one command."
        actions={<Button size="lg">Get started</Button>}
      />
    ),
    footer: {
      brand: logo,
      copyright: '© 2026 Interlace.',
    },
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
  render: () => <LandingTemplate.Skeleton />,
};
