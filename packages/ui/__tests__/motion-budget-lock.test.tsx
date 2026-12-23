/**
 * Motion budget lock for the agent-facing layout blocks (spec: .sdlc/intents/agent-facing-layouts).
 *
 * MOTION_PHILOSOPHY's budget, enforced per block:
 *   - every entry animation lasts at most 200ms;
 *   - the delays that stagger a block's parts add up to at most 150ms;
 *   - under `prefers-reduced-motion: reduce` the block starts no animation at all.
 *
 * jsdom has no animation engine, so the lock records every Web Animations
 * call (`element.animate`) a block makes. The blocks animate only through that
 * call (via `motionDuration` / `motionEase`), never through CSS keyframes,
 * which is what makes them measurable here.
 *
 * A new animated block joins BLOCKS. The last case runs the checker on a
 * fixture with a 600ms fade, so a lock that stops catching anything fails.
 */

import { act, render } from '@testing-library/react';
import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FlipGroup } from '../src/effects/flip-group.js';
import { Reveal } from '../src/effects/reveal.js';
import { SplitText } from '../src/effects/split-text.js';
import { StaggerList } from '../src/effects/stagger-list.js';
import { AgentRun } from '../src/patterns/agent-run.js';
import { InstallHero } from '../src/patterns/install-hero.js';
import { LogoStrip } from '../src/patterns/logo-strip.js';
import { MetricBand } from '../src/patterns/metric-band.js';
import { TerminalReplay } from '../src/patterns/terminal-replay.js';
import { SlowFade } from './fixtures/slow-fade.js';

const ENTRY_MAX_MS = 200;
const STAGGER_TOTAL_MAX_MS = 150;

/** A run that gains a step every 500ms: only a step that arrives later animates. */
function GrowingRun() {
  const [count, setCount] = React.useState(1);
  React.useEffect(() => {
    if (count === 4) return;
    const timer = setTimeout(() => setCount(count + 1), 500);
    return () => clearTimeout(timer);
  }, [count]);
  return (
    <AgentRun>
      {Array.from({ length: count }, (_, i) => (
        <AgentRun.Step key={i} status="done">
          Step {i}
        </AgentRun.Step>
      ))}
      <AgentRun.Status status="running" />
    </AgentRun>
  );
}

const BLOCKS: Array<{ name: string; element: () => React.ReactElement }> = [
  {
    name: 'install-hero',
    element: () => (
      <InstallHero headline="Ship it" command="npx interlace-ui init" docsHref="/docs" />
    ),
  },
  {
    name: 'terminal-replay',
    element: () => (
      <TerminalReplay
        stepDelay={500}
        steps={[
          { prompt: 'npm i', output: 'added 1 package' },
          { prompt: 'npm test' },
          { prompt: 'npm run build' },
        ]}
      />
    ),
  },
  { name: 'agent-run', element: () => <GrowingRun /> },
  { name: 'logo-strip', element: () => <LogoStrip logos={[{ name: 'Acme', src: '/acme.svg' }]} /> },
  {
    name: 'metric-band',
    element: () => (
      <MetricBand
        metrics={[
          { value: '40%', label: 'fewer incidents' },
          { value: '2s', label: 'builds' },
        ]}
      />
    ),
  },
];

type Call = { duration: number; delay: number };

let calls: Call[] = [];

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
  calls = [];
  const proto = Element.prototype as unknown as { animate: unknown };
  proto.animate = function animate(_frames: unknown, options?: number | KeyframeAnimationOptions) {
    const o = typeof options === 'number' ? { duration: options } : (options ?? {});
    calls.push({ duration: Number(o.duration ?? 0), delay: Number(o.delay ?? 0) });
    return {
      cancel() {},
      finish() {},
      finished: Promise.resolve(),
      onfinish: null,
    } as unknown as Animation;
  };
});

afterEach(() => {
  delete (Element.prototype as unknown as { animate?: unknown }).animate;
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

/** Render, let a replay run a few seconds, and return the budget breaches. */
async function breaches(element: React.ReactElement, reduce: boolean): Promise<string[]> {
  calls = [];
  stubMotion(reduce);
  vi.useFakeTimers();
  const view = render(element);
  // One act per 100ms, so a timer scheduled after a re-render also fires.
  for (let t = 0; t < 5000; t += 100) {
    await act(async () => {
      vi.advanceTimersByTime(100);
    });
  }
  view.unmount();
  if (reduce)
    return calls.length ? [`${calls.length} animation(s) started under reduced motion`] : [];
  const out = calls
    .filter((c) => c.duration > ENTRY_MAX_MS)
    .map((c) => `a ${c.duration}ms animation (budget ${ENTRY_MAX_MS}ms)`);
  const stagger = calls.reduce((sum, c) => sum + c.delay, 0);
  if (stagger > STAGGER_TOTAL_MAX_MS)
    out.push(`stagger delays total ${stagger}ms (budget ${STAGGER_TOTAL_MAX_MS}ms)`);
  return out;
}

describe('motion budget lock', () => {
  for (const block of BLOCKS) {
    it(`${block.name}: entry ≤ ${ENTRY_MAX_MS}ms, stagger ≤ ${STAGGER_TOTAL_MAX_MS}ms`, async () => {
      expect(await breaches(block.element(), false)).toEqual([]);
    });
    it(`${block.name}: no animation under prefers-reduced-motion`, async () => {
      expect(await breaches(block.element(), true)).toEqual([]);
    });
  }

  it('catches a planted 600ms fade, in both modes (the lock still bites)', async () => {
    expect(await breaches(<SlowFade />, false)).toEqual(['a 600ms animation (budget 200ms)']);
    expect(await breaches(<SlowFade />, true)).toEqual([
      '1 animation(s) started under reduced motion',
    ]);
  });

  it('terminal-replay is measured: it animates each step through element.animate', async () => {
    await breaches(BLOCKS.find((b) => b.name === 'terminal-replay')!.element(), false);
    expect(calls.length).toBe(3);
  });

  it('agent-run is measured: it animates each step that arrives after the first', async () => {
    await breaches(<GrowingRun />, false);
    expect(calls.length).toBe(3);
  });
});

/**
 * The arrival effects at their defaults. Their stagger grows with the content,
 * so what is budgeted is the window: the last piece's delay, whatever the count.
 */
describe('arrival effects at their defaults', () => {
  const words = 'one two three four five six seven eight nine ten';
  const EFFECTS: Array<[string, number, React.ReactElement]> = [
    ['Reveal', 1, <Reveal>One</Reveal>],
    ['SplitText by word', 10, <SplitText>{words}</SplitText>],
    ['SplitText by letter', 39, <SplitText by="letter">{words}</SplitText>],
    [
      'StaggerList',
      10,
      <StaggerList>
        {words.split(' ').map((w) => (
          <span key={w}>{w}</span>
        ))}
      </StaggerList>,
    ],
  ];

  it.each(EFFECTS)('%s: entry ≤ 200ms, stagger window ≤ 150ms', (_name, pieces, element) => {
    stubMotion(false);
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(private fire: (entries: unknown[]) => void) {}
        observe(target: Element) {
          this.fire([{ isIntersecting: true, intersectionRatio: 1, target }]);
        }
        unobserve() {}
        disconnect() {}
      },
    );
    render(element);
    expect(calls.length).toBeGreaterThanOrEqual(pieces);
    expect(Math.max(...calls.map((c) => c.duration))).toBeLessThanOrEqual(ENTRY_MAX_MS);
    expect(Math.max(...calls.map((c) => c.delay))).toBeLessThanOrEqual(STAGGER_TOTAL_MAX_MS);
  });

  it('FlipGroup: a new item fades in ≤ 200ms, however long the glide', () => {
    stubMotion(false);
    const list = (ids: string[]) => (
      <FlipGroup duration={520}>
        {ids.map((id) => (
          <div key={id} data-flip-id={id} />
        ))}
      </FlipGroup>
    );
    const { rerender } = render(list(['a']));
    rerender(list(['a', 'b']));
    expect(calls.map((c) => c.duration)).toEqual([ENTRY_MAX_MS]);
  });
});
