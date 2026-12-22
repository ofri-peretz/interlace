import type { Meta, StoryObj } from '@storybook/react-vite';
import { LandingTemplate } from '@interlace/ui/templates/landing-template';
import { Hero } from '@interlace/ui/patterns/hero';
import { FeatureGrid } from '@interlace/ui/patterns/feature-grid';
import { CTASection } from '@interlace/ui/patterns/cta-section';
import { Button } from '@interlace/ui/button';
import { Container } from '@interlace/ui/container';
import { Shield, Zap, Heart } from 'lucide-react';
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
  <a href="/" className="flex items-center gap-2 font-semibold">
    <span
      aria-hidden
      className="inline-block size-6 rounded-lg bg-linear-to-br from-primary to-chart-2"
    />
    <span>Interlace</span>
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
          headline="The DS for shipping pages fast"
          body="Production-grade React primitives, patterns, and templates. R1-R26 enforced, WCAG 2.2 AA hard-gated, shadcn-compatible."
          actions={
            <>
              <Button size="lg">Get started</Button>
              <Button variant="outline" size="lg">
                Read the docs
              </Button>
            </>
          }
        />
      </Container>
    ),
    features: (
      <FeatureGrid
        title="Built for production"
        features={[
          {
            icon: <Shield className="size-6" />,
            title: 'A11y first',
            description: 'WCAG 2.2 AA hard gate.',
          },
          {
            icon: <Zap className="size-6" />,
            title: 'Fast',
            description: 'RSC-friendly, streams per section.',
          },
          { icon: <Heart className="size-6" />, title: 'Open', description: 'MIT licensed.' },
        ]}
      />
    ),
    cta: (
      <CTASection
        title="Ready to ship?"
        description="Install the DS and start shipping today."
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
