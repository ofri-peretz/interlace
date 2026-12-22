/**
 * Motion lock for the effects tier (MOTION_PHILOSOPHY.md, WCAG 2.2.2).
 *
 *   - a drawn line or a count takes at most 600ms by default;
 *   - an effect that moves for more than five seconds has a pause button that
 *     really pauses it, or it stops by itself within five seconds;
 *   - under `prefers-reduced-motion: reduce` there is nothing to pause.
 *
 * jsdom has no animation engine, so each `element.animate` call is recorded
 * with a small fake that knows whether it is running.
 */

import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EdgeGlow } from '../src/effects/edge-glow.js';
import { FlowField } from '../src/effects/flow-field.js';
import { GradientMesh } from '../src/effects/gradient-mesh.js';
import { GridField } from '../src/effects/grid-field.js';
import { RotatingText } from '../src/effects/rotating-text.js';
import { Sheen } from '../src/effects/sheen.js';
import { SheenText } from '../src/effects/sheen-text.js';
import { SkyBackdrop } from '../src/effects/sky-backdrop.js';
import { Starfield } from '../src/effects/starfield.js';
import { ThreadLines } from '../src/effects/thread-lines.js';

const DRAW_MAX_MS = 600;
const UNPAUSED_MAX_MS = 5000;
const EFFECTS_DIR = resolve(__dirname, '../src/effects');

type Fake = { total: number; playState: string; play(): void; pause(): void; cancel(): void };
let animations: Fake[] = [];
let intersect: Array<(seen: boolean) => void> = [];
let frames: FrameRequestCallback[] = [];

function stubMotion(reduce: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: reduce && query.includes('prefers-reduced-motion'),
    media: query,
    onchange: null,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    dispatchEvent: () => false,
  }));
}

beforeEach(() => {
  animations = [];
  intersect = [];
  frames = [];
  stubMotion(false);
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(fn: (entries: unknown[]) => void) {
        intersect.push((seen) => fn([{ isIntersecting: seen }]));
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => frames.push(fn));
  vi.stubGlobal('cancelAnimationFrame', () => {});
  const results: Record<string, unknown> = {
    createLinearGradient: { addColorStop() {} },
    getImageData: { data: [0, 0, 0, 255] },
  };
  const context = new Proxy({}, { get: (_t, key) => () => results[String(key)], set: () => true });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as never);
  (Element.prototype as unknown as { animate: unknown }).animate = (
    _f: unknown,
    o: KeyframeAnimationOptions,
  ) => {
    const fake: Fake = {
      total: Number(o.duration) * Number(o.iterations ?? 1),
      playState: 'running',
      play() {
        fake.playState = 'running';
      },
      pause() {
        fake.playState = 'paused';
      },
      cancel() {
        fake.playState = 'idle';
      },
    };
    animations.push(fake);
    return fake;
  };
});

afterEach(() => {
  cleanup();
  delete (Element.prototype as unknown as { animate?: unknown }).animate;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const scrollTo = (seen: boolean) => act(() => intersect.forEach((fn) => fn(seen)));

/** Run one round of queued frames; returns how many asked for another. */
const runFrames = () => {
  const queued = frames;
  frames = [];
  act(() => queued.forEach((fn) => fn(performance.now())));
  return frames.length;
};

describe('default durations', () => {
  const files = readdirSync(EFFECTS_DIR).filter((f) => f.endsWith('.tsx'));
  const defaults = files.flatMap((file) =>
    [...readFileSync(resolve(EFFECTS_DIR, file), 'utf8').matchAll(/^ {2}duration = ([\d.]+),$/gm)]
      // Loops take seconds (one lap); one-shot effects take milliseconds.
      .filter((m) => Number(m[1]) >= 100)
      .map((m) => ({ file, ms: Number(m[1]) })),
  );

  it('finds the effects that take milliseconds', () => {
    expect(defaults.map((d) => d.file)).toEqual(
      expect.arrayContaining(['count-up.tsx', 'draw-on.tsx', 'marker.tsx']),
    );
  });

  it.each(defaults)(`$file: $ms ms is at most ${DRAW_MAX_MS}`, ({ ms }) => {
    expect(ms).toBeLessThanOrEqual(DRAW_MAX_MS);
  });
});

const BACKGROUNDS: Array<[string, React.ReactElement]> = [
  ['gradient-mesh', <GradientMesh key="a" />],
  ['sky-backdrop', <SkyBackdrop key="b" />],
  ['thread-lines', <ThreadLines key="c" />],
  ['grid-field', <GridField key="d" />],
];
const CANVASES: Array<[string, React.ReactElement]> = [
  ['starfield', <Starfield key="e" />],
  ['flow-field', <FlowField key="f" />],
];
const WORDS = <RotatingText words={['rules', 'fixes']} interval={1000} />;

describe('endless effects can be paused', () => {
  it.each(BACKGROUNDS)('%s: pause holds, also after scrolling away and back', (_name, element) => {
    render(element);
    scrollTo(true);
    expect(animations.length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Pause animation' }));
    expect(new Set(animations.map((a) => a.playState))).toEqual(new Set(['paused']));
    scrollTo(false);
    scrollTo(true);
    expect(new Set(animations.map((a) => a.playState))).toEqual(new Set(['paused']));
    fireEvent.click(screen.getByRole('button', { name: 'Play animation' }));
    expect(new Set(animations.map((a) => a.playState))).toEqual(new Set(['running']));
  });

  it.each(CANVASES)('%s: pause stops the frame loop and play restarts it', (_name, element) => {
    render(element);
    scrollTo(true);
    expect(runFrames()).toBe(1);
    fireEvent.click(screen.getByRole('button', { name: 'Pause animation' }));
    expect(runFrames()).toBe(0);
    scrollTo(false);
    scrollTo(true);
    expect(frames).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Play animation' }));
    expect(runFrames()).toBe(1);
  });

  it('rotating-text: pause keeps the current word', () => {
    vi.useFakeTimers();
    const { container } = render(WORDS);
    const current = () => container.querySelector('[data-current]')!.textContent;
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(current()).toBe('fixes');
    fireEvent.click(screen.getByRole('button', { name: 'Pause animation' }));
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(current()).toBe('fixes');
  });

  it.each([...BACKGROUNDS, ...CANVASES, ['rotating-text', WORDS] as [string, React.ReactElement]])(
    '%s: nothing moves and no button shows under reduced motion',
    (_name, element) => {
      stubMotion(true);
      render(element);
      expect(animations).toHaveLength(0);
      expect(screen.queryByRole('button')).toBeNull();
    },
  );
});

describe('small accents stop by themselves', () => {
  it.each([
    ['sheen', <Sheen key="a" />],
    ['sheen-text', <SheenText key="b">fast</SheenText>],
    ['edge-glow', <EdgeGlow key="c" />],
  ])(`%s: ends within ${UNPAUSED_MAX_MS}ms and does not replay on scroll`, (_name, element) => {
    render(element);
    expect(animations).toHaveLength(1);
    expect(animations[0]!.total).toBeLessThanOrEqual(UNPAUSED_MAX_MS);
    animations[0]!.playState = 'finished';
    scrollTo(false);
    scrollTo(true);
    expect(animations[0]!.playState).toBe('finished');
  });
});
