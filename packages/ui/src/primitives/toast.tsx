'use client';

/**
 * @interlace/ui — Toast
 *
 * Transient, portal-mounted notification. Wraps `@base-ui/react/toast`
 * (Provider, Portal, Viewport, Root, Title, Description, Close) and overlays
 * the Interlace tone system on top — four semantic tones (`info`, `success`,
 * `warning`, `danger`) that each render a 4px accent strip on the start edge, so the toast
 * reads without colour alone (paired with a consumer-supplied icon per
 * `ERROR_PHILOSOPHY` + `DESIGN_PRINCIPLES` #9).
 *
 * ## Anatomy
 *
 *   ToastProvider (Base UI manager — owns the timer/limit context)
 *     └─ ToastViewport (data-slot, portalled container; renders the dispatched toasts)
 *         └─ Toast (root · data-slot · data-min-viewport · tone strip)
 *             ├─ ToastTitle      (data-slot)
 *             ├─ ToastDescription (data-slot, muted)
 *             └─ ToastClose      (data-slot, top-right X)
 *
 * `<ToastViewport />` with no children renders every dispatched toast with its
 * tone icon, title, description and close button. Pass children to compose your
 * own, for example to add an action. Without a viewport nothing is shown.
 *
 * ## MIN_VIEWPORT — 320
 *
 * Toasts must remain readable on the smallest baseline viewport (iPhone SE,
 * 320 CSS-px). The viewport positions itself away from the safe-area edges
 * via padding from `--spacing-sm`, the surface itself ships at full-width
 * within the viewport container, and the tone strip never displaces text —
 * so the visual weight is identical at 320px and at 1280px.
 *
 * | Rule | Concept                          | Where in this file                                          |
 * | ---- | -------------------------------- | ----------------------------------------------------------- |
 * | R4   | Extends Base UI part + variants  | `React.ComponentProps<typeof BaseToast.Root>` + cva tone    |
 * | R6   | data-slot on every named part    | data-slot="toast" / "-title" / "-description" / "-close" / "-viewport" / "-provider" |
 * | R7   | className merged + ...rest       | `cn(toastVariants({ tone }), className)` + `{...props}` on every part |
 * | R8   | No `isXxx`; enum for >2 states   | `tone` enum: info / success / warning / danger              |
 * | R13  | Build with the ecosystem         | `@base-ui/react/toast` owns lifecycle, ARIA, focus, portal  |
 * | R14  | Declares min viewport            | `data-min-viewport={String(MIN_VIEWPORT)}` + exported const |
 * | R17  | API parity with Base UI + shadcn | Re-exports mirror Base UI part names with Interlace prefix  |
 * | R18  | Tailwind only                    | Zero inline `style`; cva + static animation classes only    |
 * | R19  | Tokens only                      | `bg-card` / `text-card-foreground` / `border-border` / `rounded-lg` / `shadow-lg` / padding from `--spacing-md` |
 * | R20  | AA contrast                      | card + card-foreground are AA-cleared in light + dark; tone strip is a non-text channel |
 * | R23  | CLS=0                            | Animations are transform/opacity only; viewport portals out of the layout flow |
 * | R26  | A11y from headless primitive     | role / aria-live / focus-trap inherited from Base UI Root   |
 *
 * Motion contract (DESIGN_PRINCIPLES #7, MOTION_PHILOSOPHY): slide-from-right
 * + fade-in over `--duration-base` with `ease-enter` on open; on close it leaves on `ease-exit` over `--duration-fast`. `useReducedMotion`
 * gates the slide so reduced-motion users get a fade-only transition (still
 * ≤200ms, no transform).
 */

import * as React from 'react';
import { Toast as BaseToast } from '@base-ui/react/toast';
import { useRender } from '@base-ui/react/use-render';
import { CircleCheck, Info, OctagonAlert, TriangleAlert, XIcon } from 'lucide-react';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '../lib/cn.js';
import { useReducedMotion } from '../lib/use-reduced-motion.js';

/**
 * Minimum viable viewport (CSS px) for this primitive. Toasts must remain
 * legible on a 320 CSS-px iPhone SE; below this width, the preflight
 * `data-interlace-dev` outline flags the regression in development.
 */
export const MIN_VIEWPORT = 320 as const;

// ─────────────────────────────────────────────────────────────────
// Tone variants — 4px start-edge accent strip + matching outline ring on
// keyboard focus. The strip is the ONLY tone-coloured channel on the
// surface (the body stays neutral `bg-card`) so the tone reads as a
// secondary signal beside the consumer-supplied icon, never as the
// sole carrier of meaning (DESIGN_PRINCIPLES #9).
// ─────────────────────────────────────────────────────────────────
const toastVariants = cva(
  [
    'pointer-events-auto relative flex w-full items-start gap-4 overflow-hidden',
    'border border-border bg-card text-card-foreground',
    'rounded-lg shadow-lg',
    // Past the provider's limit Base UI keeps the toast mounted but inert.
    'data-limited:hidden',
    'p-6 ps-8',
    'before:absolute before:start-0 before:top-0 before:h-full before:w-1',
    'before:content-[""]',
  ].join(' '),
  {
    variants: {
      tone: {
        info: 'before:bg-primary',
        success: 'before:bg-[color:var(--interlace-success)]',
        warning: 'before:bg-[color:var(--interlace-warning)]',
        danger: 'before:bg-destructive',
      },
    },
    defaultVariants: {
      tone: 'info',
    },
  },
);

// ─────────────────────────────────────────────────────────────────
// Animation classes — slide-from-right + fade. Reduced-motion path
// strips the translate so users get fade-only within the same 180ms
// envelope.
// ─────────────────────────────────────────────────────────────────
const ANIMATE_BASE =
  'transition-[transform,opacity] duration-(--duration-base) ease-enter data-[ending-style]:ease-exit data-[ending-style]:duration-(--duration-fast) will-change-[transform,opacity]';
const ANIMATE_FULL =
  'data-[starting-style]:translate-x-full data-[starting-style]:opacity-0 data-[ending-style]:translate-x-full data-[ending-style]:opacity-0 ' +
  // In a right-to-left page the viewport sits on the left edge, so the toast comes in from there.
  'rtl:data-[starting-style]:-translate-x-full rtl:data-[ending-style]:-translate-x-full';
const ANIMATE_REDUCED = 'data-[starting-style]:opacity-0 data-[ending-style]:opacity-0';

// ─────────────────────────────────────────────────────────────────
// ToastProvider — owns the toast manager (timer/limit/queue). Server
// components can render the JSX tree containing a ToastProvider, but
// the provider itself is a client surface; this file's `use client`
// pragma scopes that boundary.
// ─────────────────────────────────────────────────────────────────
function ToastProvider(props: React.ComponentProps<typeof BaseToast.Provider>) {
  return <BaseToast.Provider data-slot="toast-provider" {...props} />;
}

// ─────────────────────────────────────────────────────────────────
// ToastViewport — portalled container that pins toasts to a screen
// corner. Padding from `--spacing-md` keeps the stack clear of the
// safe-area edges on mobile (R19 / DESIGN_PRINCIPLES #5).
// ─────────────────────────────────────────────────────────────────
type ToastViewportProps = React.ComponentProps<typeof BaseToast.Viewport>;

const TONE_ICON = {
  info: Info,
  success: CircleCheck,
  warning: TriangleAlert,
  danger: OctagonAlert,
} as const;

/** The toasts dispatched through the manager, newest first. */
function DispatchedToasts() {
  const { toasts } = BaseToast.useToastManager();
  return toasts.map((toast) => {
    // `type` is any string in Base UI; one we have no tone for reads as info.
    const tone =
      toast.type && Object.hasOwn(TONE_ICON, toast.type)
        ? (toast.type as keyof typeof TONE_ICON)
        : 'info';
    const Icon = TONE_ICON[tone];
    return (
      <Toast key={toast.id} toast={toast} tone={tone}>
        <Icon className="size-4 shrink-0" aria-hidden />
        <div className="flex min-w-0 flex-col gap-2">
          <ToastTitle />
          <ToastDescription />
        </div>
        <ToastClose />
      </Toast>
    );
  });
}

const ToastViewport = React.forwardRef<HTMLDivElement, ToastViewportProps>(function ToastViewport(
  { className, children, ...props },
  ref,
) {
  return (
    <BaseToast.Portal>
      <BaseToast.Viewport
        ref={ref}
        data-slot="toast-viewport"
        data-min-viewport={String(MIN_VIEWPORT)}
        className={cn(
          'fixed inset-x-0 bottom-0 z-toast flex w-full flex-col gap-4 p-6',
          'xs:inset-x-auto xs:end-0 xs:bottom-0 xs:max-w-float',
          'focus-visible:outline-hidden',
          className,
        )}
        {...props}
      >
        {children ?? <DispatchedToasts />}
      </BaseToast.Viewport>
    </BaseToast.Portal>
  );
});
ToastViewport.displayName = 'ToastViewport';

// ─────────────────────────────────────────────────────────────────
// Toast (root) — the styled surface. When wired through ToastProvider
// + useToastManager, consumers pass the `toast` object Base UI hands
// them; for static / screenshot stories the prop is optional and we
// render a structurally-identical surface via `useRender` (a `<div>`)
// so the visual snapshot stays deterministic without spinning up a
// real manager.
// ─────────────────────────────────────────────────────────────────
type ToastRootBaseProps = React.ComponentProps<typeof BaseToast.Root>;

type ToastProps = Omit<ToastRootBaseProps, 'toast'> &
  VariantProps<typeof toastVariants> & {
    /** Base UI toast object from `useToastManager().toasts[i]`. Optional for static render. */
    toast?: ToastRootBaseProps['toast'];
  };

const Toast = React.forwardRef<HTMLDivElement, ToastProps>(function Toast(
  { className, tone = 'info', toast, ...props },
  ref,
) {
  const reduceMotion = useReducedMotion();
  const animation = cn(ANIMATE_BASE, reduceMotion ? ANIMATE_REDUCED : ANIMATE_FULL);

  const sharedProps = {
    'data-slot': 'toast',
    'data-min-viewport': String(MIN_VIEWPORT),
    'data-tone': tone ?? undefined,
    className: cn(toastVariants({ tone }), animation, className),
    ...props,
  } as const;

  // When `toast` is wired (production path), delegate to Base UI Root so the
  // manager owns lifecycle / focus / swipe / aria-live.
  if (toast) {
    return <BaseToast.Root ref={ref} toast={toast} {...sharedProps} />;
  }

  // Static path — no manager required. Render a `<div>` with the same
  // surface so screenshot stories stay deterministic. Base UI's Root
  // allows `style` to be a `(state) => CSSProperties` callback; a plain
  // `<div>` only accepts a static `CSSProperties`, so we narrow here.
  //
  // Provide the ToastStaticContext so descendant ToastTitle /
  // ToastDescription fall back to plain <h2>/<p> rendering instead of
  // throwing Base UI error #66 (which fires when Title/Description try
  // to read the manager context that isn't there).
  const { style: rawStyle, ...divProps } = sharedProps as typeof sharedProps & {
    style?: React.CSSProperties | ((state: unknown) => React.CSSProperties | undefined);
  };
  const style = typeof rawStyle === 'function' ? undefined : rawStyle;
  return (
    <ToastStaticContext.Provider value={true}>
      <div ref={ref} {...divProps} style={style} />
    </ToastStaticContext.Provider>
  );
});
Toast.displayName = 'Toast';

// ─────────────────────────────────────────────────────────────────
// Static-render context — set to `true` by the Toast root when it
// degraded to a plain <div> (no `toast` prop). ToastTitle / Description
// read this and fall back to plain <h2> / <p> rendering instead of
// reaching for BaseToast.Title / Description which require the
// dispatcher context (and throw Base UI error #66 without it).
//
// This makes static screenshot stories AND any consumer rendering
// preset toasts work without ToastProvider — the title/description
// still ship the same styling + data-slot, just without the manager-
// driven ARIA wiring that's irrelevant when there's no live toast
// object to associate with.
// ─────────────────────────────────────────────────────────────────
const ToastStaticContext = React.createContext(false);

// ─────────────────────────────────────────────────────────────────
// ToastTitle / ToastDescription — typography parts. Title carries the
// document outline ARIA, description is muted-foreground per the
// reading-vs-UI typography contract.
// ─────────────────────────────────────────────────────────────────
type ToastTitleProps = React.ComponentProps<typeof BaseToast.Title>;

const ToastTitle = React.forwardRef<HTMLHeadingElement, ToastTitleProps>(function ToastTitle(
  { className, ...props },
  ref,
) {
  const isStatic = React.useContext(ToastStaticContext);
  const styles = cn('font-body text-ui font-semibold text-card-foreground', className);
  if (isStatic) {
    // Plain <h2> when there's no active toast context. Same styling +
    // data-slot; loses the manager-driven aria-labelledby linkage,
    // but the root <Toast> already provides role="status" + aria-live
    // so the title still announces correctly.
    return (
      <h2
        ref={ref}
        data-slot="toast-title"
        className={styles}
        {...(props as React.ComponentProps<'h2'>)}
      />
    );
  }
  return <BaseToast.Title ref={ref} data-slot="toast-title" className={styles} {...props} />;
});
ToastTitle.displayName = 'ToastTitle';

type ToastDescriptionProps = React.ComponentProps<typeof BaseToast.Description>;

const ToastDescription = React.forwardRef<HTMLParagraphElement, ToastDescriptionProps>(
  function ToastDescription({ className, ...props }, ref) {
    const isStatic = React.useContext(ToastStaticContext);
    const styles = cn('font-body text-ui-sm text-muted-foreground', className);
    if (isStatic) {
      return (
        <p
          ref={ref}
          data-slot="toast-description"
          className={styles}
          {...(props as React.ComponentProps<'p'>)}
        />
      );
    }
    return (
      <BaseToast.Description
        ref={ref}
        data-slot="toast-description"
        className={styles}
        {...props}
      />
    );
  },
);
ToastDescription.displayName = 'ToastDescription';

// ─────────────────────────────────────────────────────────────────
// ToastClose — the dismiss affordance. Lucide X icon (R13: outlined
// iconography only) inside a Base UI Close that owns the focus +
// keyboard contract.
// ─────────────────────────────────────────────────────────────────
type ToastCloseProps = React.ComponentProps<typeof BaseToast.Close>;

const ToastClose = React.forwardRef<HTMLButtonElement, ToastCloseProps>(function ToastClose(
  { className, children, 'aria-label': ariaLabel = 'Close', ...props },
  ref,
) {
  return (
    <BaseToast.Close
      ref={ref}
      data-slot="toast-close"
      aria-label={ariaLabel}
      className={cn(
        'ms-auto inline-flex size-6 shrink-0 items-center justify-center rounded-sm',
        'text-muted-foreground hover:text-foreground',
        'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:ring-ring',
        'transition-colors',
        className,
      )}
      {...props}
    >
      {children ?? <XIcon className="size-4" aria-hidden />}
    </BaseToast.Close>
  );
});
ToastClose.displayName = 'ToastClose';

// ─────────────────────────────────────────────────────────────────
// ToastTrigger — convenience trigger that, on click, dispatches a
// toast through Base UI's manager. Lives here (rather than in the
// story) so consumers get a typed, ref-forwarding, slot-renderable
// trigger out of the box. Mirrors Button's `render` prop seam (R12)
// so a consumer can swap the rendered element for a Button without
// double-wrapping.
// ─────────────────────────────────────────────────────────────────
type ToastTriggerProps = Omit<React.ComponentProps<'button'>, 'title'> & {
  /** Toast title surfaced to assistive tech. */
  title?: React.ReactNode;
  /** Toast body text. */
  description?: React.ReactNode;
  /** Tone forwarded to Toast root via `type` so consumers can branch on it. */
  tone?: NonNullable<VariantProps<typeof toastVariants>['tone']>;
  /** Replace the rendered element (e.g. `<Button>`). Same seam as Button. */
  render?: useRender.RenderProp;
};

function ToastTrigger({
  className,
  title,
  description,
  tone = 'info',
  render,
  onClick,
  ...props
}: ToastTriggerProps) {
  const manager = BaseToast.useToastManager();

  const handleClick = React.useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      onClick?.(event);
      if (event.defaultPrevented) return;
      manager.add({ title, description, type: tone });
    },
    [manager, onClick, title, description, tone],
  );

  const element = useRender({
    render: render ?? <button type="button" />,
    props: {
      'data-slot': 'toast-trigger',
      'data-tone': tone,
      className: cn(className),
      onClick: handleClick,
      ...props,
    },
  });

  return element;
}

export {
  Toast,
  ToastClose,
  ToastDescription,
  ToastProvider,
  ToastTitle,
  ToastTrigger,
  ToastViewport,
  toastVariants,
};
export type {
  ToastCloseProps,
  ToastDescriptionProps,
  ToastProps,
  ToastTitleProps,
  ToastTriggerProps,
  ToastViewportProps,
};
