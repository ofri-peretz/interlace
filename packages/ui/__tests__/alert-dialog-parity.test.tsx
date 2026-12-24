import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { AlertDialogCompose } from '../src/primitives/alert-dialog';

// ENG-54: the way out is never a smaller, fainter target than the way in.
const SIZE = ['rounded-lg', 'px-6', 'py-2', 'font-medium'];

afterEach(cleanup);

describe('AlertDialogCompose dismiss parity (ENG-54)', () => {
  it.each(['primary', 'destructive'] as const)(
    'Cancel matches Confirm in size class and weight (%s)',
    (confirmTone) => {
      render(
        <AlertDialogCompose
          open
          trigger={<button type="button">Open</button>}
          title="Delete project?"
          confirmTone={confirmTone}
        />,
      );
      const cancel = screen.getByRole('button', { name: 'Cancel' });
      const confirm = screen.getByRole('button', { name: 'Confirm' });
      for (const cls of SIZE) {
        expect(confirm.className.split(/\s+/)).toContain(cls);
        expect(cancel.className.split(/\s+/)).toContain(cls);
      }
      // Full-contrast text and a visible edge, not muted or ghosted.
      expect(cancel.className).toContain('text-foreground');
      expect(cancel.className).toContain('border-border');
      expect(cancel.className).not.toMatch(/opacity-|text-muted/);
    },
  );
});

describe('AlertDialogBackdrop', () => {
  it('dims the page in both themes instead of taking the text colour', () => {
    render(
      <AlertDialogCompose open trigger={<button type="button">Open</button>} title="Delete?" />,
    );
    const backdrop = document.querySelector('[data-slot="alert-dialog-backdrop"]');
    expect(backdrop?.className).toContain('bg-black/50');
    expect(backdrop?.className).not.toContain('bg-foreground');
  });
});
