/** StatusTemplate: summary from component states, incident list, empty history. */
import { cleanup, render, screen } from '@testing-library/react';
import axe from 'axe-core';
import { afterEach, describe, expect, it } from 'vitest';

import { MIN_VIEWPORT, StatusTemplate } from '../src/templates/status-template.js';

afterEach(cleanup);

const up = [
  { id: 'site', name: 'Website', operational: true, since: '2026-12-01T00:00:00Z' },
  { id: 'api', name: 'API', operational: true },
];

describe('StatusTemplate', () => {
  it('says all operational and shows the empty history', () => {
    render(<StatusTemplate data-testid="s" components={up} />);
    const root = screen.getByTestId('s');
    expect(root.getAttribute('data-min-viewport')).toBe(String(MIN_VIEWPORT));
    expect(root.getAttribute('data-state')).toBe('operational');
    expect(screen.getByRole('status').textContent).toBe('All systems operational');
    expect(screen.getByText('since 2026-12-01 00:00 UTC')).toBeTruthy();
    expect(screen.getByText('No incidents recorded.')).toBeTruthy();
  });

  it('counts down components and names the incident by component', () => {
    render(
      <StatusTemplate
        data-testid="s"
        components={[up[0]!, { ...up[1]!, operational: false }]}
        incidents={[
          { id: '1', componentId: 'api', started: '2026-12-02T10:00:00Z', detail: 'HTTP 502' },
          {
            id: '2',
            componentId: 'site',
            started: '2026-12-01T09:00:00Z',
            resolved: '2026-12-01T09:15:00Z',
          },
        ]}
      />,
    );
    expect(screen.getByTestId('s').getAttribute('data-state')).toBe('degraded');
    expect(screen.getByRole('status').textContent).toBe('1 of 2 components down');
    const items = document.querySelectorAll('[data-slot="status-incident"]');
    expect(items[0]!.getAttribute('data-state')).toBe('ongoing');
    expect(items[0]!.textContent).toContain('API');
    expect(items[0]!.textContent).toContain('HTTP 502');
    expect(items[1]!.textContent).toContain('2026-12-01 09:00 UTC – 2026-12-01 09:15 UTC');
  });

  it('renders slots, falls back on unknown ids and unparseable times', () => {
    render(
      <StatusTemplate
        data-testid="s"
        description="Checked every 15 minutes."
        summary="Custom summary"
        footer="Last checked now"
        components={up}
        incidents={[{ id: '1', componentId: 'gone', started: 'not-a-date' }]}
      />,
    );
    expect(screen.getByText('Checked every 15 minutes.')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toBe('Custom summary');
    expect(screen.getByText('Last checked now')).toBeTruthy();
    const item = document.querySelector('[data-slot="status-incident"]')!;
    expect(item.textContent).toContain('gone');
    expect(item.textContent).toContain('not-a-date');
  });

  it('uses a custom formatTime and renders the skeleton', () => {
    render(<StatusTemplate data-testid="s" components={up} formatTime={() => 'T'} />);
    expect(screen.getByText('since T')).toBeTruthy();
    cleanup();
    render(<StatusTemplate.Skeleton />);
    const sk = document.querySelectorAll('[data-slot="status-template-skeleton"]');
    expect(sk).toHaveLength(1);
    expect(sk[0]!.getAttribute('aria-busy')).toBe('true');
  });

  it('has no axe violations', async () => {
    const { container } = render(<StatusTemplate data-testid="s" components={up} />);
    const r = await axe.run(container, { rules: { region: { enabled: false } } });
    expect(r.violations).toEqual([]);
  });
});
