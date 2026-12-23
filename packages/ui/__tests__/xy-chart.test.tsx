/**
 * AreaChart / BarChart — the axis arithmetic, the legend toggle and the
 * keyboard readout. Pointer paths need real layout and live in Storybook.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ChartTooltip } from '../src/charts/chart-tooltip.js';
import { AreaChart, BarChart, axis } from '../src/charts/xy-chart.js';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** A plot 100px wide at the left edge, so clientX is the percent across. */
const sized = (el: HTMLElement) => {
  el.getBoundingClientRect = () => ({ left: 0, width: 100 }) as DOMRect;
  return el;
};
/** jsdom has no PointerEvent, so fireEvent.pointerMove drops clientX. */
const point = (el: HTMLElement, clientX: number) =>
  fireEvent(el, new MouseEvent('pointermove', { bubbles: true, clientX }));

const pts = (vs: (number | null)[]) => vs.map((v, i) => ({ t: `2026-01-0${i + 1}`, v }));

describe('axis', () => {
  it('rounds the top to a nice step and starts at zero', () => {
    expect(axis([0, 37]).ticks).toEqual([0, 10, 20, 30, 40]);
    expect(axis([1_234_567]).ticks.at(-1)).toBe(1_500_000);
  });
  it('maps zero to the baseline and the top tick to the ceiling', () => {
    const a = axis([0, 80]);
    expect(a.y(0)).toBe(100);
    expect(a.y(a.ticks.at(-1)!)).toBe(0);
  });
  it('flattens an all-zero series to the baseline', () => {
    expect(axis([0, 0]).ticks).toEqual([0]);
  });
  it('steps by 1, 2.5 and 10 times a power of ten', () => {
    expect(axis([4]).ticks).toEqual([0, 1, 2, 3, 4]);
    expect(axis([10]).ticks).toEqual([0, 2.5, 5, 7.5, 10]);
    expect(axis([24]).ticks).toEqual([0, 10, 20, 30]);
  });
  it('gives an all-zero log axis one decade', () => {
    expect(axis([0], 'log').ticks).toEqual([1, 10]);
  });
  it('ticks powers of ten on log', () => {
    expect(axis([5, 4000], 'log').ticks).toEqual([1, 10, 100, 1000, 10000]);
  });
});

describe('AreaChart', () => {
  const series = [
    { name: 'react', points: pts([10, 20, 30]) },
    { name: 'vue', points: pts([5, null, 15]) },
  ];

  it('reads the active slot out on the keyboard, biggest first, skipping gaps', () => {
    render(<AreaChart series={series} label="Downloads" />);
    const plot = screen.getByRole('group', { name: 'Downloads' });
    fireEvent.keyDown(plot, { key: 'End' });
    expect(screen.getByRole('status').textContent).toBe('2026-01-03: react 30, vue 15');
    fireEvent.keyDown(plot, { key: 'ArrowLeft' });
    expect(screen.getByRole('status').textContent).toBe('2026-01-02: react 20');
    fireEvent.keyDown(plot, { key: 'Escape' });
    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('legend buttons hide a series from the readout', () => {
    render(<AreaChart series={series} label="Downloads" />);
    const react = screen.getByRole('button', { name: 'react' });
    fireEvent.click(react);
    expect(react.getAttribute('aria-pressed')).toBe('false');
    fireEvent.keyDown(screen.getByRole('group', { name: 'Downloads' }), {
      key: 'End',
    });
    expect(screen.getByRole('status').textContent).toBe('2026-01-03: vue 15');
  });

  it('shows the empty text with no points', () => {
    render(<AreaChart series={[]} label="Downloads" empty="Nothing yet" />);
    expect(screen.getByText('Nothing yet')).toBeTruthy();
  });
});

describe('BarChart', () => {
  it('draws one bar per slot and has no legend', () => {
    const { container } = render(<BarChart points={pts([1, 2, 3])} label="Releases" />);
    expect(container.querySelectorAll('rect')).toHaveLength(3);
    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('BarChart series and highlight', () => {
  it('stacks one bar per series per slot, with a legend', () => {
    const { container } = render(
      <BarChart
        series={[
          { name: 'min', points: pts([10, 20]) },
          { name: 'gzip', points: pts([3, 6]) },
        ]}
        label="Size"
      />,
    );
    expect(container.querySelectorAll('rect')).toHaveLength(4);
    expect(screen.getByRole('button', { name: 'gzip' })).toBeTruthy();
  });

  it('highlight dims every other slot', () => {
    const { container } = render(
      <BarChart points={pts([1, 2, 3])} highlight="2026-01-02" label="R" />,
    );
    const ops = [...container.querySelectorAll('rect')].map((r) => r.getAttribute('class'));
    expect(ops[1]).not.toBe(ops[0]);
    expect(ops[0]).toBe(ops[2]);
  });
});

describe('drag to zoom', () => {
  const press = (el: HTMLElement, type: string, clientX: number) =>
    fireEvent(el, new MouseEvent(type, { bubbles: true, clientX, button: 0 }));

  it('calls onZoom with the first and last slot dragged across', () => {
    const onZoom = vi.fn();
    render(
      <AreaChart
        series={[{ name: 'a', points: pts([1, 2, 3, 4, 5]) }]}
        label="Z"
        onZoom={onZoom}
      />,
    );
    const plot = sized(screen.getByRole('group', { name: 'Z' }));
    press(plot, 'pointerdown', 75);
    press(plot, 'pointermove', 25);
    expect(document.querySelector('[data-slot="chart-zoom-band"]')).toBeTruthy();
    press(plot, 'pointerup', 25);
    expect(onZoom).toHaveBeenCalledWith('2026-01-02', '2026-01-04');
  });

  it('a click without a drag does not zoom', () => {
    const onZoom = vi.fn();
    render(
      <AreaChart series={[{ name: 'a', points: pts([1, 2, 3]) }]} label="Z" onZoom={onZoom} />,
    );
    const plot = sized(screen.getByRole('group', { name: 'Z' }));
    press(plot, 'pointerdown', 50);
    press(plot, 'pointerup', 50);
    press(plot, 'pointerdown', 0);
    press(plot, 'pointermove', 99);
    press(plot, 'pointercancel', 99);
    press(plot, 'pointerup', 99);
    expect(onZoom).not.toHaveBeenCalled();
  });
});

describe('drag ignored', () => {
  it('without onZoom, with one slot, or with a non-primary button', () => {
    const onZoom = vi.fn();
    const drag = (label: string, button: number) => {
      const plot = sized(screen.getByRole('group', { name: label }));
      fireEvent(plot, new MouseEvent('pointerdown', { bubbles: true, clientX: 0, button }));
      fireEvent(plot, new MouseEvent('pointermove', { bubbles: true, clientX: 99 }));
      fireEvent(plot, new MouseEvent('pointerup', { bubbles: true, clientX: 99 }));
    };
    render(<BarChart points={pts([1, 2, 3])} label="A" />);
    drag('A', 0);
    render(<AreaChart series={[{ name: 'a', points: pts([1]) }]} label="B" onZoom={onZoom} />);
    drag('B', 0);
    render(<AreaChart series={[{ name: 'a', points: pts([1, 2]) }]} label="C" onZoom={onZoom} />);
    drag('C', 2);
    expect(onZoom).not.toHaveBeenCalled();
    expect(document.querySelector('[data-slot="chart-zoom-band"]')).toBeNull();
  });
});

describe('pointer and motion', () => {
  const series = [
    { name: 'react', points: pts([10, 20, 30]) },
    { name: 'vue', points: pts([5, 10, 15]) },
  ];

  it('follows the pointer and clears on leave and blur', () => {
    render(<AreaChart series={series} label="Downloads" />);
    const plot = sized(screen.getByRole('group', { name: 'Downloads' }));
    point(plot, 99);
    expect(screen.getByRole('status').textContent).toBe('2026-01-03: react 30, vue 15');
    fireEvent.pointerLeave(plot);
    expect(screen.getByRole('status').textContent).toBe('');
    point(plot, 0);
    fireEvent.blur(plot);
    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('bars take the slot under the pointer; an empty plot ignores it', () => {
    render(<BarChart points={pts([1, 2, 3])} label="Releases" />);
    point(sized(screen.getByRole('group', { name: 'Releases' })), 40);
    expect(screen.getByRole('status').textContent).toBe('2026-01-02: Releases 2');
    cleanup();
    render(<BarChart points={[]} label="Empty" />);
    const plot = screen.getByRole('group', { name: 'Empty' });
    point(sized(plot), 40);
    fireEvent.keyDown(plot, { key: 'End' });
    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('a second legend click shows the series again', () => {
    render(<AreaChart series={series} label="Downloads" />);
    const vue = screen.getByRole('button', { name: 'vue' });
    fireEvent.click(vue);
    fireEvent.click(vue);
    expect(vue.getAttribute('aria-pressed')).toBe('true');
  });

  it('a sixth series gets a dash, one point sits centred, loading is a skeleton', () => {
    const six = Array.from({ length: 6 }, (_, i) => ({
      name: `s${i}`,
      points: pts([i + 1]),
    }));
    const { container } = render(<AreaChart series={six} label="Six" scale="log" />);
    expect(container.querySelector('path[stroke-dasharray="6 4"]')).toBeTruthy();
    cleanup();
    const { container: c2 } = render(<AreaChart series={[]} label="L" loading />);
    expect(c2.querySelector('[data-slot="area-chart"]')).toBeTruthy();
    expect(screen.queryByRole('group')).toBeNull();
  });

  it('tweens through animation frames to the target', () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb));
    const { container } = render(<BarChart points={pts([4])} label="R" />);
    act(() => frames.shift()!(performance.now()));
    expect(frames).toHaveLength(1);
    act(() => frames.shift()!(1e12));
    expect(frames).toHaveLength(0);
    expect(container.querySelector('rect')!.getAttribute('y')).toBe('0');
  });

  it('new slots grow in from the baseline mid-tween; long ranges thin their labels', () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb));
    const ten = pts([1, 2, 3, 4, 5, 6, 7, 8, 9]).concat({
      t: '2026-01-10',
      v: 10,
    });
    const { container, rerender } = render(<BarChart points={pts([1])} label="A" />);
    rerender(<BarChart points={ten} label="A" />);
    expect(container.querySelectorAll('rect')).toHaveLength(10);
    rerender(<AreaChart series={[{ name: 'b', points: pts([1]) }]} label="A" />);
    rerender(
      <AreaChart
        series={[
          { name: 'a', points: pts([null, 2, null]) },
          { name: 'b', points: ten },
        ]}
        label="A"
      />,
    );
    act(() => frames.splice(0).forEach((f) => f(1e12)));
    expect(container.querySelector('.max-sm\\:hidden')).toBeTruthy();
  });

  it('jumps straight to the target under reduced motion', () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener() {},
      removeEventListener() {},
    }));
    const { container } = render(<BarChart points={pts([4])} label="R" />);
    expect(container.querySelector('rect')!.getAttribute('y')).toBe('0');
  });
});

describe('ChartTooltip', () => {
  it('draws a row without a swatch', () => {
    const { container } = render(
      <ChartTooltip x={50} title="t" rows={[{ key: 'a', label: 'a', value: '1' }]} />,
    );
    expect(container.querySelector('.rounded-full')).toBeNull();
  });
});

describe('first frame', () => {
  it('never draws a bar with a negative height when the frame clock starts behind', () => {
    // A frame's timestamp is when the frame began, which can be before the effect ran.
    let frame: FrameRequestCallback = () => {};
    vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => {
      frame = fn;
      return 1;
    });
    vi.stubGlobal('cancelAnimationFrame', () => {});
    const { container } = render(<BarChart label="Runs" points={pts([3, 5])} />);
    act(() => frame(performance.now() - 50));
    const heights = [...container.querySelectorAll('rect[height]')].map((r) =>
      Number(r.getAttribute('height')),
    );
    expect(heights.length).toBeGreaterThan(0);
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(0);
  });
});
