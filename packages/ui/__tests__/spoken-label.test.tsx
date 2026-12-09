/**
 * The words the spoken-label lock moved into props reach the accessibility
 * tree, and the English defaults are unchanged when a page passes nothing.
 */
import * as React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { Dialog, DialogContent, DialogTitle } from '../src/primitives/dialog.js';
import { Sheet, SheetContent, SheetTitle } from '../src/primitives/sheet.js';
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from '../src/primitives/pagination.js';
import { SectionIndex } from '../src/primitives/section-index.js';

afterEach(cleanup);

describe('spoken labels', () => {
  it('dialog and sheet name their X from closeLabel, "Close" by default', () => {
    render(
      <Dialog open>
        <DialogContent closeLabel="סגירה">
          <DialogTitle>כותרת</DialogTitle>
        </DialogContent>
      </Dialog>,
    );
    expect(screen.getByRole('button', { name: 'סגירה' })).toBeTruthy();
    cleanup();
    render(
      <Sheet open>
        <SheetContent>
          <SheetTitle>Title</SheetTitle>
        </SheetContent>
      </Sheet>,
    );
    expect(screen.getByRole('button', { name: 'Close' })).toBeTruthy();
  });

  it('pagination translates its words and keeps the English names by default', () => {
    render(
      <Pagination>
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious href="#" label="السابق" aria-label="الصفحة السابقة" />
          </PaginationItem>
          <PaginationItem>
            <PaginationEllipsis label="المزيد" />
          </PaginationItem>
          <PaginationItem>
            <PaginationNext href="#" />
          </PaginationItem>
        </PaginationContent>
      </Pagination>,
    );
    expect(screen.getByRole('link', { name: 'الصفحة السابقة' }).textContent).toContain('السابق');
    expect(screen.getByRole('link', { name: 'Go to next page' }).textContent).toContain('Next');
    expect(screen.getByText('المزيد').className).toContain('sr-only');
  });

  it('section index speaks the position through spokenIndex', () => {
    const { container } = render(
      <SectionIndex data-testid="s" value={2} spokenIndex={(n) => `פרק ${n}:`}>
        Agenda
      </SectionIndex>,
    );
    expect(container.querySelector('.sr-only')!.textContent).toBe('פרק 2:');
  });
});

describe('breadcrumb ellipsis', () => {
  it('is heard by its label; only the glyph is hidden', async () => {
    const { BreadcrumbEllipsis } = await import('../src/primitives/breadcrumb.js');
    render(<BreadcrumbEllipsis label="עוד" />);
    expect(screen.getByText('עוד').closest('[aria-hidden]')).toBeNull();
  });
});

describe('topbar', () => {
  it('names its navigation and its new-tab hint from props, English by default', async () => {
    const { Topbar } = await import('../src/patterns/topbar.js');
    const links = [
      { href: '/a', label: 'א' },
      { href: 'https://example.com', label: 'ב', external: true },
    ];
    const { container } = render(
      <Topbar
        logo={<a href="/">Home</a>}
        links={links}
        mobileNav="wrap"
        navLabel="ראשי"
        newTabLabel="(נפתח בכרטיסייה חדשה)"
      />,
    );
    expect(screen.getAllByRole('navigation', { name: 'ראשי' }).length).toBe(2);
    const external = [...container.querySelectorAll('a[target="_blank"]')];
    expect(external.length).toBeGreaterThan(0);
    for (const a of external) {
      expect(a.querySelector('.sr-only')!.textContent).toBe(' (נפתח בכרטיסייה חדשה)');
    }
    cleanup();
    const english = render(<Topbar logo={<a href="/">Home</a>} links={links} mobileNav="wrap" />);
    expect(screen.getAllByRole('navigation', { name: 'Primary' }).length).toBe(2);
    expect(english.container.querySelector('a[target="_blank"] .sr-only')!.textContent).toBe(
      ' (opens in a new tab)',
    );
  });
});

describe('attribute words (audit row 19)', () => {
  const topbar = { logo: <a href="/">Home</a>, links: [], mobileNav: 'wrap' as const };

  it('templates name their landmarks from props, English by default', async () => {
    const { DocsPageTemplate } = await import('../src/templates/docs-page-template.js');
    const { DashboardTemplate } = await import('../src/templates/dashboard-template.js');
    const { SettingsTemplate } = await import('../src/templates/settings-template.js');
    render(
      <DocsPageTemplate
        topbar={topbar}
        sidebar="s"
        toc="t"
        body="b"
        sidebarLabel="ניווט"
        tocLabel="תוכן העניינים"
      />,
    );
    expect(screen.getByRole('complementary', { name: 'ניווט' })).toBeTruthy();
    expect(screen.getByRole('complementary', { name: 'תוכן העניינים' })).toBeTruthy();
    cleanup();
    render(<DocsPageTemplate topbar={topbar} sidebar="s" toc="t" body="b" />);
    expect(screen.getByRole('complementary', { name: 'Section navigation' })).toBeTruthy();
    expect(screen.getByRole('complementary', { name: 'Table of contents' })).toBeTruthy();
    cleanup();
    render(
      <DashboardTemplate topbar={topbar} sidebar="s" sidebarLabel="القائمة">
        x
      </DashboardTemplate>,
    );
    expect(screen.getByRole('complementary', { name: 'القائمة' })).toBeTruthy();
    cleanup();
    render(
      <DashboardTemplate topbar={topbar} sidebar="s">
        x
      </DashboardTemplate>,
    );
    expect(screen.getByRole('complementary', { name: 'Primary navigation' })).toBeTruthy();
    cleanup();
    const sections = [{ id: 'a', label: 'A', href: '#a' }];
    render(
      <SettingsTemplate topbar={topbar} sections={sections} activeSection="a" navLabel="הגדרות">
        x
      </SettingsTemplate>,
    );
    expect(screen.getByRole('navigation', { name: 'הגדרות' })).toBeTruthy();
    cleanup();
    render(
      <SettingsTemplate topbar={topbar} sections={sections} activeSection="a">
        x
      </SettingsTemplate>,
    );
    expect(screen.getByRole('navigation', { name: 'Settings sections' })).toBeTruthy();
  });

  it('timeline map names each lane through laneLabel', async () => {
    const { TimelineMap } = await import('../src/patterns/timeline-map.js');
    const items = [{ id: 'a', href: '/a', label: 'A', category: 'Guides', date: '2026-01-10' }];
    render(
      <TimelineMap items={items} data-testid="map">
        <TimelineMap.Chart laneLabel={(lane) => `פריטים: ${lane}`} />
      </TimelineMap>,
    );
    expect(screen.getByRole('group', { name: 'פריטים: Guides' })).toBeTruthy();
    cleanup();
    render(
      <TimelineMap items={items} data-testid="map">
        <TimelineMap.Chart />
      </TimelineMap>,
    );
    expect(screen.getByRole('group', { name: 'Guides items' })).toBeTruthy();
  });

  it('article card meta chips take their words from metaLabels', async () => {
    const { ArticleCard } = await import('../src/patterns/article-card.js');
    const meta = { reactions: 1, comments: 2, readingTimeMinutes: 5, views: 9 };
    const { container } = render(
      <ArticleCard
        href="/a"
        title="T"
        meta={meta}
        metaLabels={{ views: 'צפיות', minutes: (n) => `${n} דק׳` }}
        data-testid="card"
      />,
    );
    const chip = (part: string) =>
      container.querySelector(`[data-slot="article-card-meta-${part}"]`)!;
    expect(chip('views').getAttribute('title')).toBe('צפיות');
    expect(chip('reading-time').textContent).toBe('5 דק׳');
    expect(chip('comments').getAttribute('title')).toBe('Comments');
  });

  it('newsletter form labels its email field from props', async () => {
    const { NewsletterForm } = await import('../src/patterns/newsletter-form.js');
    render(<NewsletterForm emailLabel="דוא״ל" emailPlaceholder="name@example.com" />);
    const field = screen.getByLabelText('דוא״ל');
    expect(field.getAttribute('placeholder')).toBe('name@example.com');
    cleanup();
    render(<NewsletterForm />);
    expect(screen.getByLabelText('Email').getAttribute('placeholder')).toBe('you@interlace.tools');
  });
});
