/**
 * Layout faults that render without an error: a margin on a box that does not
 * exist, a title printed twice, a button only its accessible name explains, and
 * a focus outline around part of the thing you press.
 */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { ArticleCard, FeaturedArticleCard } from '../src/patterns/article-card.js';
import { FlipCard } from '../src/patterns/flip-card.js';
import { ShareButtons } from '../src/patterns/share-buttons.js';
import { SectionBoundary } from '../src/primitives/section-boundary.js';

afterEach(cleanup);

describe('SectionBoundary', () => {
  const classes = (className?: string) => {
    const { container } = render(
      <SectionBoundary name="part" className={className}>
        body
      </SectionBoundary>,
    );
    return [...container.querySelector('section')!.classList];
  };

  it('adds no box by default', () => {
    expect(classes()).toContain('contents');
  });

  it('is a box when it is given a style, because display: contents ignores margins', () => {
    expect(classes('mt-16')).toEqual(['mt-16']);
  });
});

describe('an article card without a cover', () => {
  it('shows a featured title once', () => {
    render(<FeaturedArticleCard data-testid="card" title="Ship it" href="/a" />);
    expect(screen.getAllByText('Ship it')).toHaveLength(1);
  });

  it('keeps the title on a grid tile placeholder', () => {
    render(<ArticleCard data-testid="card" title="Ship it" href="/a" />);
    expect(screen.getAllByText('Ship it')).toHaveLength(2);
  });
});

describe('ShareButtons', () => {
  it('names every button in words a sighted reader can see', () => {
    const { container } = render(<ShareButtons url="https://example.com" title="Ship it" />);
    const words = [
      ...container.querySelectorAll('[data-slot^="share-"]:not([data-slot="share-buttons"])'),
    ].map((el) => el.textContent);
    expect(words).toEqual(['Twitter', 'Bluesky', 'LinkedIn', 'Copy link']);
  });
});

describe('FlipCard', () => {
  it('outlines the whole face, which is what a press turns', () => {
    render(<FlipCard front="Q" back="A" />);
    const list = screen.getByRole('button', { name: /Show answer/ }).classList;
    expect(list).toContain('focus-visible:after:outline-2');
    expect(list).toContain('focus-visible:outline-hidden');
    expect(list).not.toContain('focus-visible:outline-2');
  });
});
