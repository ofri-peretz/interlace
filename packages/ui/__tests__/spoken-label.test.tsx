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
