/**
 * Native ErrorFallback: the same rules as the web one (reports once, never shows the message,
 * announces as an alert, moves screen-reader focus to the title). There is no React Native
 * renderer in Node, so `react-native` and the kit's own views are replaced by DOM stand-ins that
 * keep the props this component sets (`accessibilityRole`, `onPress`, refs). What is proved here is
 * the component's logic and the props it passes; how a device draws them is the app's to check.
 * @vitest-environment jsdom
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { setAccessibilityFocus } = vi.hoisted(() => ({ setAccessibilityFocus: vi.fn() }));

vi.mock('react-native', async () => {
  const react = await import('react');
  const View = react.forwardRef<HTMLDivElement, Record<string, unknown>>(function View(props, ref) {
    const { accessibilityRole, accessibilityLiveRegion, children } = props as {
      accessibilityRole?: string;
      accessibilityLiveRegion?: string;
      children?: React.ReactNode;
    };
    return react.createElement(
      'div',
      { ref, 'data-role': accessibilityRole, 'data-live': accessibilityLiveRegion },
      children,
    );
  });
  return {
    View,
    // The component hands the ref's node straight back to these two; the ref is the node here.
    findNodeHandle: (node: unknown) => node,
    AccessibilityInfo: { setAccessibilityFocus },
  };
});
vi.mock('../src/screen', () => ({
  Screen: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));
vi.mock('../src/stack', () => ({
  Stack: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock('../src/text', () => ({
  Text: ({ children, tone, variant }: { children: React.ReactNode; tone?: string; variant?: string }) => (
    <p data-tone={tone} data-variant={variant}>
      {children}
    </p>
  ),
}));
vi.mock('../src/button', () => ({
  Button: ({ children, onPress, variant }: { children: React.ReactNode; onPress: () => void; variant?: string }) => (
    <button type="button" data-variant={variant} onClick={onPress}>
      {children}
    </button>
  ),
}));

import { defaultErrorLog, recentErrors, setReporter } from '@interlace/ui/error-report';
import type { ErrorReport } from '@interlace/ui/error-report-model';
import { ErrorFallback, type ErrorFallbackProps } from '../src/error-fallback';

const kept = (id: string): ErrorReport => ({ id, at: 1, where: 'w', message: 'm', fatal: false, count: 1 });

beforeEach(() => {
  setAccessibilityFocus.mockClear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  setReporter(null);
  defaultErrorLog.clear();
});

function setup(props: Partial<ErrorFallbackProps> = {}) {
  const report = vi.fn((_error: unknown, _where: string): ErrorReport | void => kept('ab12cdef'));
  const retry = vi.fn();
  const error = new Error('the secret message the person typed: hunter2');
  const ui = (extra: Partial<ErrorFallbackProps> = {}) => (
    <ErrorFallback error={error} where="route: play" report={report} retry={retry} {...props} {...extra} />
  );
  const view = render(ui());
  return { ...view, report, retry, error, ui };
}

describe('ErrorFallback (native)', () => {
  it('shows the title, the description and Try again; Go back only with onBack', () => {
    setup();
    expect(screen.getByText('Something went wrong here')).toBeTruthy();
    expect(screen.getByText('Try again in a moment.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Go back' })).toBeNull();
    cleanup();
    const onBack = vi.fn();
    setup({ onBack });
    fireEvent.click(screen.getByRole('button', { name: 'Go back' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('reports once on mount with the place; the same error again does not report, a new one does', () => {
    const { report, error, ui, rerender } = setup();
    expect(report).toHaveBeenCalledTimes(1);
    expect(report).toHaveBeenCalledWith(error, 'route: play');
    rerender(ui());
    expect(report).toHaveBeenCalledTimes(1);
    const next = new Error('another');
    rerender(ui({ error: next }));
    expect(report).toHaveBeenCalledTimes(2);
    expect(report).toHaveBeenLastCalledWith(next, 'route: play');
  });

  it('reports once even when React runs the effect twice (StrictMode)', () => {
    const report = vi.fn((): ErrorReport | void => kept('ab12cdef'));
    render(
      <React.StrictMode>
        <ErrorFallback error={new Error('x')} where="route: play" report={report} retry={() => undefined} />
      </React.StrictMode>,
    );
    expect(report).toHaveBeenCalledTimes(1);
  });

  it('Try again calls retry, or reset when only that is given', () => {
    const { retry } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalledTimes(1);
    cleanup();
    const reset = vi.fn();
    setup({ retry: undefined, reset });
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(reset).toHaveBeenCalledTimes(1);
  });

  it('with neither retry nor reset, hides Try again and warns in development', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    setup({ retry: undefined });
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain('retry');
  });

  it('does not warn in production', () => {
    vi.stubEnv('NODE_ENV', 'production');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    setup({ retry: undefined });
    expect(warn).not.toHaveBeenCalled();
  });

  it('is an alert, polite on Android, and its title is a header', () => {
    const { container } = setup();
    const alert = container.querySelector('[data-role="alert"]');
    expect(alert).not.toBeNull();
    expect(alert?.getAttribute('data-live')).toBe('polite');
    expect(container.querySelector('[data-role="header"]')?.textContent).toBe('Something went wrong here');
  });

  it('moves screen-reader focus to the title once, and not again on re-render', () => {
    const { container, ui, rerender } = setup();
    expect(setAccessibilityFocus).toHaveBeenCalledTimes(1);
    expect(setAccessibilityFocus).toHaveBeenCalledWith(container.querySelector('[data-role="header"]'));
    rerender(ui());
    rerender(ui({ error: new Error('another') }));
    expect(setAccessibilityFocus).toHaveBeenCalledTimes(1);
  });

  it('never shows the message or the stack', () => {
    const { container, error } = setup();
    const text = container.textContent ?? '';
    expect(text).not.toContain('hunter2');
    expect(text).not.toContain(error.message);
    expect(text).not.toContain(String(error.stack).split('\n')[1]?.trim() ?? '\u0000');
  });

  it('shows the reference the report gave, last; hides it with showReference={false} or no report', () => {
    const { container } = setup();
    expect(screen.getByText('Reference: ab12')).toBeTruthy();
    const last = container.querySelectorAll('p');
    expect(last[last.length - 1]?.textContent).toBe('Reference: ab12');
    cleanup();
    setup({ showReference: false });
    expect(screen.queryByText(/Reference:/)).toBeNull();
    cleanup();
    setup({ report: () => undefined });
    expect(screen.queryByText(/Reference:/)).toBeNull();
  });

  it('renders the reassurance the app wrote, as given, and the labels it replaced', () => {
    setup({ reassurance: <p>Your progress is saved.</p>, labels: { title: 'Oops', retry: 'Again' } });
    expect(screen.getByText('Your progress is saved.')).toBeTruthy();
    expect(screen.getByText('Oops')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Again' })).toBeTruthy();
  });

  it('reports to the default log when no report is injected', () => {
    const error = new Error('boom');
    act(() => {
      render(<ErrorFallback error={error} where="route: play" retry={() => undefined} />);
    });
    expect(recentErrors().map((r) => r.where)).toContain('route: play');
  });
});
