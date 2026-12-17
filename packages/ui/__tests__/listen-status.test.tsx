/**
 * ListenStatus: a step waiting for something to arrive. Locks the live
 * region, the state attribute, and that the waiting ping only runs when
 * motion is allowed.
 */
import { cleanup, render, screen } from '@testing-library/react';
import axe from 'axe-core';
import { afterEach, describe, expect, it } from 'vitest';

import { ListenStatus, MIN_VIEWPORT } from '../src/patterns/listen-status.js';

afterEach(cleanup);

describe('ListenStatus', () => {
  it('is a polite live region carrying its state', () => {
    render(<ListenStatus status="waiting">Waiting for the first event</ListenStatus>);
    const status = screen.getByRole('status');
    expect(status?.getAttribute('aria-live')).toBe('polite');
    expect(status?.getAttribute('data-status')).toBe('waiting');
    expect(status?.getAttribute('data-min-viewport')).toBe(String(MIN_VIEWPORT));
    expect(status?.textContent).toContain('Waiting for the first event');
  });

  it('pings only under motion-safe, and the indicator is hidden', () => {
    const { container } = render(<ListenStatus status="waiting">Waiting</ListenStatus>);
    const indicator = container.querySelector('[data-slot="listen-status-indicator"]')!;
    expect(indicator?.hasAttribute('aria-hidden')).toBe(true);
    const ping = indicator.querySelector('.motion-safe\\:animate-ping');
    expect(ping).not.toBeNull();
    expect(indicator.querySelector('[class*=" animate-ping"]')).toBeNull();
  });

  it('shows detail and swaps the indicator', () => {
    const { container } = render(
      <ListenStatus status="error" detail="Run it again." indicator={<span data-testid="mine" />}>
        Nothing arrived
      </ListenStatus>,
    );
    expect(screen.getByRole('status')?.getAttribute('data-status')).toBe('error');
    expect(container.querySelector('[data-slot="listen-status-detail"]')?.textContent).toContain('Run it again.');
    expect(screen.getByTestId('mine')).toBeTruthy();
  });

  it('has no axe violations in any state', async () => {
    for (const status of ['waiting', 'received', 'error'] as const) {
      const { container, unmount } = render(<ListenStatus status={status}>Status</ListenStatus>);
      const results = await axe.run(container, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
      expect(results.violations.map((v) => v.id)).toEqual([]);
      unmount();
    }
  });
});
