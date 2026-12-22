'use client';

/**
 * @interlace/ui — FlowField
 *
 * Streams of light that run in from one edge of a stage, converge on a
 * single point and branch out again toward the other edge: a picture of
 * "many signals become one result". Every stream is its own colour, the
 * convergence point leans a little toward the pointer, and the whole thing
 * is one `<canvas>` behind your content.
 *
 * ## Why one canvas
 *
 * Like `Starfield`: one surface, one frame loop, one resize path, no DOM node
 * per particle. The loop sleeps when the stage scrolls out of view or the tab
 * is hidden.
 *
 * ## Colour from the cascade
 *
 * Canvas cannot read `var()`. Each stream colour is applied to the canvas as
 * its CSS `color` and read back through `getComputedStyle`, so `var(--chart-1)`,
 * `oklch(…)` or a hex all work, and a theme switch is picked up on resize.
 *
 * ## Motion
 *
 * Under `prefers-reduced-motion: reduce` the field paints one static frame
 * (the streams drawn as lines with their particles frozen in place) and
 * requests no frame. The pointer is only listened to when motion is allowed.
 * The canvas is `aria-hidden` and `pointer-events-none`; it carries no meaning.
 *
 * | Rule | Concept                 | Where in this file                                   |
 * | ---- | ----------------------- | ---------------------------------------------------- |
 * | R4   | Extends native el       | `canvas` props, minus children                        |
 * | R6   | data-slot               | `flow-field`                                          |
 * | R7   | cn + ...rest            | `cn(…, className)` + `{...props}`                     |
 * | R19  | Tokens only             | colours default to `--chart-*` tokens                 |
 * | R23  | CLS=0                   | `absolute inset-0`, never in flow                     |
 * | R25  | Client component        | canvas + animation frames need the DOM                |
 */

import * as React from 'react';

import { cn } from '../lib/cn.js';
import { listen } from '../lib/events.js';
import { frameLoop } from '../lib/frame.js';
import { observeIntersection, observeResize } from '../lib/observe.js';
import { onPageVisibility } from '../lib/page.js';
import { useReducedMotion } from '../lib/use-reduced-motion.js';
import { PauseControl, usePause, type PauseLabels } from './pause-control.js';

export interface FlowFieldProps
  extends Omit<React.ComponentPropsWithoutRef<'canvas'>, 'children' | 'aria-hidden'>, PauseLabels {
  /** One CSS colour per stream; the count of colours is the count of streams. @default ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)'] */
  colors?: readonly string[];
  /** Particles on each stream. @default 14 */
  particles?: number;
  /** Seconds one particle takes to cross the stage. @default 7 */
  duration?: number;
  /** How far the convergence point leans toward the pointer, 0 to 1. `0` ignores the pointer. @default 0.06 */
  follow?: number;
}

type Point = readonly [number, number];

interface Stream {
  color: string;
  from: Point;
  to: Point;
  offsets: number[];
}

const TRAIL = 6;

/** A CSS colour (variable, `oklch()`…) as the string the canvas will accept. */
function resolveColor(canvas: HTMLCanvasElement, value: string): string {
  canvas.style.color = value;
  const computed = getComputedStyle(canvas).color || value;
  canvas.style.color = '';
  return computed;
}

/** Point `t` (0–1) along a cubic curve whose control points keep a horizontal tangent at both ends. */
function along(a: Point, b: Point, t: number): Point {
  const mid = (a[0] + b[0]) / 2;
  const u = 1 - t;
  const x = u * u * u * a[0] + 3 * u * u * t * mid + 3 * u * t * t * mid + t * t * t * b[0];
  const y = u * u * u * a[1] + 3 * u * u * t * a[1] + 3 * u * t * t * b[1] + t * t * t * b[1];
  return [x, y];
}

export function FlowField({
  colors = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)'],
  particles = 14,
  duration = 7,
  follow = 0.06,
  pauseLabel,
  playLabel,
  className,
  ...props
}: FlowFieldProps) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();
  const { gateRef, control } = usePause();
  const colorKey = colors.join('|');

  React.useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const gate = gateRef.current;

    let width = 0;
    let height = 0;
    let streams: Stream[] = [];
    let stopLoop: (() => void) | null = null;
    // Time spent stopped is skipped, so play carries on from the held frame.
    let stoppedAt: number | null = null;
    let skipped = 0;
    const now = () => (stoppedAt ?? performance.now()) - skipped;
    let visible = true;
    // Pointer lean, in stage fractions from the centre; eased toward its target.
    let target: Point = [0, 0];
    let lean: Point = [0, 0];

    const layout = () => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const list = colorKey ? colorKey.split('|') : [];
      const n = Math.max(list.length, 1);
      streams = list.map((value, i) => {
        const spread = (i + 0.5) / n;
        return {
          color: resolveColor(canvas, value),
          from: [0, height * (0.1 + 0.8 * spread)],
          // Each stream leaves on the opposite side of where it arrived, so the branches cross.
          to: [width, height * (0.1 + 0.8 * (1 - spread))],
          offsets: Array.from(
            { length: particles },
            (_, k) => (k + Math.random() * 0.6) / particles,
          ),
        };
      });
    };

    const paint = (time: number) => {
      ctx.clearRect(0, 0, width, height);
      lean = [lean[0] + (target[0] - lean[0]) * 0.05, lean[1] + (target[1] - lean[1]) * 0.05];
      const hub: Point = [width * (0.5 + lean[0] * follow), height * (0.5 + lean[1] * follow)];
      const phase = reduced ? 0 : time / (duration * 1000);
      for (const s of streams) {
        ctx.strokeStyle = s.color;
        ctx.fillStyle = s.color;
        ctx.lineWidth = 1;
        ctx.globalAlpha = 0.14;
        ctx.beginPath();
        for (let k = 0; k <= 40; k++) {
          const t = k / 40;
          const [x, y] = t < 0.5 ? along(s.from, hub, t * 2) : along(hub, s.to, t * 2 - 1);
          if (k === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        for (const offset of s.offsets) {
          const base = (offset + phase) % 1;
          for (let k = 0; k < TRAIL; k++) {
            // Each trail dot sits a hair behind the head, smaller and fainter.
            const t = Math.max(0, base - k * 0.006);
            const [x, y] = t < 0.5 ? along(s.from, hub, t * 2) : along(hub, s.to, t * 2 - 1);
            // Brightest at the hub, where the streams meet.
            const glow = 1 - Math.abs(t - 0.5) * 2;
            ctx.globalAlpha = (0.15 + 0.7 * glow) * (1 - k / TRAIL);
            ctx.beginPath();
            ctx.arc(x, y, 1.6 - k * 0.15, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.globalAlpha = 1;
    };

    const loop = (time: number) => {
      if (stoppedAt !== null) {
        skipped += time - stoppedAt;
        stoppedAt = null;
      }
      paint(time - skipped);
      if (visible && !document.hidden && !gate.paused) return true;
      stoppedAt = time;
      stopLoop = null;
      return false;
    };
    const start = () => {
      if (reduced || gate.paused || stopLoop) return;
      stopLoop = frameLoop(loop);
    };

    layout();
    paint(0);
    gate.sync = start;
    start();

    const onPointer = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = (event.clientX - rect.left) / rect.width - 0.5;
      const y = (event.clientY - rect.top) / rect.height - 0.5;
      target = [Math.max(-1, Math.min(1, x * 2)), Math.max(-1, Math.min(1, y * 2))];
    };
    const stopPointer =
      !reduced && follow > 0
        ? listen(window, 'pointermove', onPointer, { passive: true })
        : () => {};

    const stopResize = observeResize(canvas, () => {
      layout();
      paint(now());
    });
    const stopIo = observeIntersection(canvas, (entry) => {
      visible = entry.isIntersecting;
      if (visible) start();
    });
    const stopVisibility = onPageVisibility(() => {
      if (!document.hidden) start();
    });

    return () => {
      gate.sync = () => {};
      stopLoop?.();
      stopLoop = null;
      stopPointer();
      stopResize();
      stopIo();
      stopVisibility();
    };
  }, [colorKey, particles, duration, follow, reduced, gateRef]);

  return (
    <>
      <canvas
        ref={canvasRef}
        data-slot="flow-field"
        className={cn('pointer-events-none absolute inset-0 size-full', className)}
        {...props}
        aria-hidden
      />
      {!reduced ? (
        <PauseControl {...control} pauseLabel={pauseLabel} playLabel={playLabel} />
      ) : null}
    </>
  );
}
