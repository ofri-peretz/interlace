/**
 * A dispatched toast has to reach the screen. ToastTrigger used to add to the
 * manager while nothing in the package rendered it, so a click did nothing.
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import {
  Toast,
  ToastProvider,
  ToastTitle,
  ToastTrigger,
  ToastViewport,
} from '../src/primitives/toast';

afterEach(cleanup);

const slot = (name: string) => document.querySelector(`[data-slot="${name}"]`);

function fire(tone: 'info' | 'success' | 'warning' | 'danger' = 'info') {
  render(
    <ToastProvider timeout={0}>
      <ToastTrigger tone={tone} title="Build passed" description="42 checks, 0 failures.">
        Fire
      </ToastTrigger>
      <ToastViewport />
    </ToastProvider>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Fire' }));
}

describe('ToastViewport', () => {
  it.each(['info', 'success', 'warning', 'danger'] as const)(
    'shows a dispatched %s toast with its title, description, tone and icon',
    async (tone) => {
      fire(tone);
      await waitFor(() => expect(slot('toast')).not.toBeNull());
      expect(slot('toast')?.getAttribute('data-tone')).toBe(tone);
      expect(slot('toast-title')?.textContent).toBe('Build passed');
      expect(slot('toast-description')?.textContent).toBe('42 checks, 0 failures.');
      // Tone is never carried by colour alone.
      expect(slot('toast')?.querySelector(':scope > svg[aria-hidden]')).not.toBeNull();
    },
  );

  it('removes the toast when its close button is pressed', async () => {
    fire();
    await waitFor(() => expect(slot('toast-close')).not.toBeNull());
    fireEvent.click(slot('toast-close')!);
    await waitFor(() => expect(slot('toast')).toBeNull());
  });

  it('renders the children it is given instead of the default toasts', async () => {
    render(
      <ToastProvider timeout={0}>
        <ToastTrigger title="Default">Fire</ToastTrigger>
        <ToastViewport>
          <Toast>
            <ToastTitle>Mine</ToastTitle>
          </Toast>
        </ToastViewport>
      </ToastProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Fire' }));
    await waitFor(() => expect(slot('toast-title')?.textContent).toBe('Mine'));
    expect(document.querySelectorAll('[data-slot="toast"]')).toHaveLength(1);
  });
});
