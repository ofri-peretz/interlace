import { act, render, screen } from '@testing-library/react';
import axe from 'axe-core';
import * as React from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AgentRun, MIN_VIEWPORT } from '../src/patterns/agent-run.js';

const STATUSES = [
  ['queued', 'Queued'],
  ['running', 'Running'],
  ['done', 'Done'],
  ['failed', 'Failed'],
] as const;

const slot = (name: string) => document.querySelector<HTMLElement>(`[data-slot="${name}"]`)!;
const animate = vi.fn();

function reducedMotion(reduce: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: reduce && query.includes('prefers-reduced-motion'),
    media: query,
    addEventListener() {},
    removeEventListener() {},
  }));
}

beforeEach(() => {
  animate.mockClear();
  (Element.prototype as unknown as { animate: unknown }).animate = animate;
  reducedMotion(false);
});
afterEach(() => {
  delete (Element.prototype as unknown as { animate?: unknown }).animate;
  vi.unstubAllGlobals();
});

describe('AgentRun', () => {
  it.each(STATUSES)('a %s step says "%s" in words, for assistive tech', (status, word) => {
    render(
      <AgentRun>
        <AgentRun.Step status={status}>Read cart.ts</AgentRun.Step>
      </AgentRun>,
    );
    const step = screen.getByRole('listitem');
    expect(step.getAttribute('data-status')).toBe(status);
    expect(step.textContent).toContain('Read cart.ts');
    expect(step.textContent).toContain(word);
  });

  it('gives each status its own icon, so colour is never the only sign', () => {
    render(
      <AgentRun>
        {STATUSES.map(([status]) => (
          <AgentRun.Step key={status} status={status}>
            Step
          </AgentRun.Step>
        ))}
      </AgentRun>,
    );
    const shapes = [...document.querySelectorAll('[data-slot="agent-run-icon"]')].map(
      (el) => el.innerHTML,
    );
    expect(new Set(shapes).size).toBe(4);
  });

  it('announces a status change politely, from a region that was already there', () => {
    const run = (status: 'running' | 'failed') => (
      <AgentRun>
        <AgentRun.Status status={status}>12s</AgentRun.Status>
      </AgentRun>
    );
    const { rerender } = render(run('running'));
    const live = document.querySelector('[aria-live="polite"]')!;
    expect(live.textContent).toBe('Running');
    rerender(run('failed'));
    expect(document.querySelector('[aria-live="polite"]')).toBe(live);
    expect(live.textContent).toBe('Failed');
    // A ticking timer beside the status is shown, not spoken on every tick.
    expect(slot('agent-run-status').textContent).toContain('12s');
  });

  it('has one live region however many steps it shows', () => {
    render(
      <AgentRun>
        <AgentRun.Step status="done">One</AgentRun.Step>
        <AgentRun.Step status="running">Two</AgentRun.Step>
        <AgentRun.Status status="running" />
      </AgentRun>,
    );
    expect(document.querySelectorAll('[aria-live]')).toHaveLength(1);
  });

  it('shows the diff counts, says them in words, and keeps the signs in front on RTL pages', () => {
    render(<AgentRun.Diff added={9} removed={3} />);
    const shown = slot('agent-run-diff').querySelector('[aria-hidden]')!;
    expect(shown.textContent).toBe('+9 -3');
    expect(shown.getAttribute('dir')).toBe('ltr');
    expect(screen.getByText('9 added, 3 removed')).toBeTruthy();
  });

  it('speaks the labels it is given', () => {
    render(
      <AgentRun>
        <AgentRun.Step status="done" label="Listo">
          Leer
        </AgentRun.Step>
        <AgentRun.Status status="done" label="Terminado" />
        <AgentRun.Step status="done" label="Listo">
          <AgentRun.Diff added={1} removed={0} label="1 agregada" />
        </AgentRun.Step>
      </AgentRun>,
    );
    const text = slot('agent-run').textContent!;
    expect(text).toContain('Terminado');
    expect(text).toContain('1 agregada');
    expect(text).not.toMatch(/Done|added/);
  });

  describe('motion', () => {
    const run = (steps: string[]) => (
      <AgentRun>
        {steps.map((s) => (
          <AgentRun.Step key={s} status="done">
            {s}
          </AgentRun.Step>
        ))}
      </AgentRun>
    );

    it('fades in only a step that arrives later, not what the page loaded with', () => {
      const { rerender } = render(run(['a', 'b']));
      expect(animate).not.toHaveBeenCalled();
      rerender(run(['a', 'b', 'c']));
      expect(animate).toHaveBeenCalledTimes(1);
      expect((animate.mock.contexts[0] as HTMLElement).textContent).toContain('c');
    });

    it('does not replay server-rendered steps that hydrate after the run', async () => {
      const run = (
        <AgentRun>
          <React.Suspense>
            <AgentRun.Step status="done">Read cart.ts</AgentRun.Step>
          </React.Suspense>
        </AgentRun>
      );
      const html = `<div>${renderToString(run)}</div>`;
      const container = new DOMParser().parseFromString(html, 'text/html').body.firstElementChild!;
      document.adoptNode(container);
      const root = await act(async () => hydrateRoot(container, run));
      expect(animate).not.toHaveBeenCalled();
      await act(async () => root.unmount());
    });

    it('is still under reduced motion', () => {
      reducedMotion(true);
      const { rerender } = render(run(['a']));
      rerender(run(['a', 'b']));
      expect(animate).not.toHaveBeenCalled();
    });
  });

  it('hands each part its ref', () => {
    const step = React.createRef<HTMLLIElement>();
    const seen = vi.fn();
    render(
      <AgentRun>
        <AgentRun.Step ref={step} status="done">
          One
        </AgentRun.Step>
        <AgentRun.Step ref={seen} status="done">
          Two
        </AgentRun.Step>
      </AgentRun>,
    );
    expect(step.current?.textContent).toContain('One');
    expect(seen.mock.calls[0]![0].textContent).toContain('Two');
  });

  it('stays a list in Safari, which drops the role from an unstyled one', () => {
    render(<AgentRun aria-label="Fix cart rounding" />);
    expect(slot('agent-run').getAttribute('role')).toBe('list');
  });

  it('shows a zero beside the status', () => {
    render(<AgentRun.Status status="queued">{0}</AgentRun.Status>);
    expect(slot('agent-run-status').textContent).toBe('Queued0');
  });

  it('renders the whole run on the server', () => {
    const html = renderToString(
      <AgentRun>
        <AgentRun.Step status="done">Read cart.ts</AgentRun.Step>
        <AgentRun.Status status="done" />
      </AgentRun>,
    );
    expect(html).toContain('Read cart.ts');
    expect(html).toContain(`data-min-viewport="${MIN_VIEWPORT}"`);
  });

  it('has no axe violations', async () => {
    const { container } = render(
      <AgentRun aria-label="Fix cart rounding">
        {STATUSES.map(([status]) => (
          <AgentRun.Step key={status} status={status}>
            Edit cart.ts <AgentRun.Diff added={9} removed={3} />
          </AgentRun.Step>
        ))}
        <AgentRun.Status status="running">12s</AgentRun.Status>
      </AgentRun>,
    );
    const results = await axe.run(container, {
      rules: { 'color-contrast': { enabled: false }, region: { enabled: false } },
    });
    expect(results.violations.map((v) => v.id)).toEqual([]);
  });
});
