import type { Meta, StoryObj } from '@storybook/react-vite';
import { BlogHomeTemplate } from '@interlace/ui/templates/blog-home-template';
import { ArticleListGrid } from '@interlace/ui/patterns/article-list-grid';
import { NewsletterForm } from '@interlace/ui/patterns/newsletter-form';
import { ThreadMark } from '@interlace/ui/thread-mark';
import { withRtl } from '@/decorators';

const meta: Meta<typeof BlogHomeTemplate> = {
  title: 'Templates/BlogHomeTemplate',
  component: BlogHomeTemplate,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'Blog index surface: topbar, greeting hero, featured + recent article grid, optional newsletter capture, footer. The default shape for a personal or company blog home. For a filtered index use `TagTemplate`; for a single post use `ArticleTemplate`.',
      },
    },
  },
  argTypes: {
    topbar: {
      control: 'object',
      description: 'Props forwarded to Topbar.',
      table: { category: 'Data' },
    },
    hero: {
      control: false,
      description: 'Optional greeting / about block above the grid.',
      table: { category: 'Slots', type: { summary: 'ReactNode' } },
    },
    articles: {
      control: false,
      description: 'Required. The rendered post list — normally an ArticleListGrid.',
      table: { category: 'Slots', type: { summary: 'ReactNode' } },
    },
    newsletter: {
      control: false,
      description: 'Optional capture form. Omit to drop the section entirely.',
      table: { category: 'Slots', type: { summary: 'ReactNode' } },
    },
    footer: {
      control: 'object',
      description: 'Props forwarded to Footer.',
      table: { category: 'Data' },
    },
  },
};

export default meta;
type Story = StoryObj<typeof BlogHomeTemplate>;

const logo = (
  <a href="/" className="flex items-center gap-2 font-semibold">
    <ThreadMark size="sm" />
    <span>Ofri&apos;s Blog</span>
  </a>
);

const posts = [
  {
    title: 'Read the syntax tree, not the printed source',
    description: 'A regex over source text passed every test and still missed the bug.',
    href: '/articles/syntax-tree',
    imageUrl: '/images/cover-a.svg',
    tags: ['eslint', 'ast'],
    'data-testid': 'blog-featured',
  },
  {
    title: 'Your test passes on the broken code',
    description: 'Run it against the old version first. If it is green there, it proves nothing.',
    href: '/articles/test-the-test',
    tags: ['testing'],
    'data-testid': 'blog-post-test',
  },
  {
    title: 'What a lockfile diff tells a reviewer',
    description: 'Three lines worth reading in a two-thousand-line change.',
    href: '/articles/lockfile-diff',
    tags: ['npm', 'security'],
    'data-testid': 'blog-post-lockfile',
  },
  {
    title: 'Exit codes are an interface',
    description: 'A command that fails with 0 breaks every script that trusts it.',
    href: '/articles/exit-codes',
    tags: ['cli'],
    'data-testid': 'blog-post-exit-codes',
  },
];

export const Default: Story = {
  args: {
    topbar: {
      logo,
      links: [
        { href: '/blog', label: 'Articles' },
        { href: '/about', label: 'About' },
      ],
    },
    articles: <ArticleListGrid title="Latest posts" featured={posts[0]} posts={posts.slice(1)} />,
    newsletter: (
      <div className="mx-auto max-w-prose px-6 py-16">
        <NewsletterForm
          title="Get new posts in your inbox"
          description="One email per published article. No spam."
        />
      </div>
    ),
    footer: {
      brand: logo,
      copyright: '© 2026 Ofri Peretz.',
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
  render: () => <BlogHomeTemplate.Skeleton />,
};
