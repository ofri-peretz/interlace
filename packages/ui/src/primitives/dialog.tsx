'use client';

/**
 * @interlace/ui — Dialog (gold-standard reference for the interlace-component skill)
 *
 * A MODAL dialog: it traps focus, dismisses on Escape and on an outside click,
 * marks the rest of the page inert while open, and restores focus to the
 * trigger on close. Base UI owns all of that, which is exactly why this file
 * never says so anywhere else — and why a reader searching for "modal I can
 * close with escape" could not find it. Behaviour a consumer relies on has to
 * be written down in the file they install, not left implicit in a dependency.
 *
 * This file is the canonical example of the portable component-modeling floor.
 * Every rule R1–R26 from `skills/interlace-component/SKILL.md` that is applicable
 * to a Dialog primitive is illustrated here.
 *
 * | Rule | Concept                          | Where in this file                                            |
 * | ---- | -------------------------------- | ------------------------------------------------------------- |
 * | R4   | Extends native el + JSDoc        | `React.ComponentProps<typeof BaseDialog.*>` on every export   |
 * | R5   | data-testid type-required        | Inherited via consumer-supplied `data-testid` on `...props`   |
 * | R6   | data-slot on every named part    | `data-slot="dialog"` / `"dialog-trigger"` / `"dialog-portal"` / `"dialog-close"` / `"dialog-overlay"` / `"dialog-popup"` |
 * | R7   | className merged + ...rest + ref | `cn(...)` merged className; `{...props}` spread to root       |
 * | R8   | No `isXxx` prefix on booleans    | All boolean props inherited from Base UI use the no-`is` form |
 * | R11  | Composition over prop-drilling   | DialogContent / DialogHeader / DialogFooter / DialogTitle / DialogDescription compound parts |
 * | R12  | Reuse primitives — don't wrap    | XIcon from lucide-react is slotted, not wrapped in a `DialogCloseIcon` |
 * | R13  | Build with the ecosystem         | `@base-ui/react/dialog` provides keyboard / focus / portal / ARIA |
 * | R14  | Controlled + uncontrolled        | Inherited from `BaseDialog.Root` — `open` + `onOpenChange` + `defaultOpen` |
 * | R16  | No internal coupling             | DialogClose accepts children; consumer slots their own button if needed |
 * | R17  | API parity with MUI/shadcn       | Shape mirrors shadcn/ui Dialog + Base UI primitives — no deviation |
 * | R18  | Tailwind only — no inline style  | Every visual class is Tailwind; zero `style={{}}` in this file |
 * | R19  | Tokens only — no raw hex/rgba    | Visual classes use theme tokens (`bg-background`, `text-foreground`, `border`) |
 * | R20  | AA contrast                      | Tokens guarantee contrast in light + dark via the theme       |
 * | R23  | CLS=0                            | Overlay is positioned via `fixed inset-0`; no layout shift     |
 * | R24  | Product-neutral vocabulary       | All names structural (`Dialog`, `Title`, `Description`, `Footer`) — no domain terms |
 * | R26  | A11y from headless primitive     | All ARIA / keyboard / focus handled by `@base-ui/react/dialog` |
 *
 * Out of scope here (rules that don't apply to this primitive):
 * - R3 / R12 (RFC, wrappers) — this is shipped reference code, not a new RFC.
 * - R9 / R10 — event shape inherited from Base UI; sub-element access is via slots, not `xxxProps`.
 * - R21 / R22 — layout primitives (Section/Container) are sibling components, not Dialog concerns.
 * - R25 — `'use client'` is correct for an interactive dialog; not a server component.
 *
 * Consumer-side, this file is the answer to "what does a state-of-the-art primitive look like?"
 */

import * as React from 'react';
import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import { XIcon } from 'lucide-react';

import { cn } from '../lib/cn.js';

/**
 * Minimum viable viewport (CSS px) — DESIGN_PRINCIPLES #14. The popup is
 * `max-w-[calc(100%-2rem)]`, so it fits the 320px iPhone SE floor with the
 * 16px gutter intact; the close button sits inside that box, never off-screen.
 * Projected onto the popup (Base UI's `Dialog.Root` renders no DOM node).
 */
export const MIN_VIEWPORT = 320 as const;

function Dialog(props: React.ComponentProps<typeof BaseDialog.Root>) {
  return <BaseDialog.Root data-slot="dialog" {...props} />;
}

function DialogTrigger(
  props: React.ComponentProps<typeof BaseDialog.Trigger>,
) {
  return <BaseDialog.Trigger data-slot="dialog-trigger" {...props} />;
}

function DialogPortal(props: React.ComponentProps<typeof BaseDialog.Portal>) {
  return <BaseDialog.Portal data-slot="dialog-portal" {...props} />;
}

function DialogClose(props: React.ComponentProps<typeof BaseDialog.Close>) {
  return <BaseDialog.Close data-slot="dialog-close" {...props} />;
}

function DialogOverlay({
  className,
  ...props
}: React.ComponentProps<typeof BaseDialog.Backdrop>) {
  return (
    <BaseDialog.Backdrop
      data-slot="dialog-overlay"
      className={cn(
        // `bg-black/50` is intentional and NOT a token miss: a scrim must
        // darken the page in BOTH themes. A theme-paired token would invert
        // in dark mode and wash the surface out instead of dimming it.
        'data-[open]:animate-in data-[open]:ease-enter data-[open]:duration-(--duration-base) data-[closed]:animate-out data-[closed]:ease-exit data-[closed]:duration-(--duration-fast) data-[closed]:fade-out-0 data-[open]:fade-in-0 fixed inset-0 z-overlay bg-black/50',
        className,
      )}
      {...props}
    />
  );
}

function DialogContent({
  className,
  children,
  showCloseButton = true,
  closeLabel = 'Close',
  ...props
}: React.ComponentProps<typeof BaseDialog.Popup> & {
  showCloseButton?: boolean;
  /** What a screen reader says for the corner X. Translate it with the page. @default 'Close' */
  closeLabel?: string;
}) {
  return (
    <DialogPortal>
      <DialogOverlay />
      <BaseDialog.Popup
        data-slot="dialog-content"
        data-min-viewport={String(MIN_VIEWPORT)}
        data-close-button={showCloseButton ? '' : undefined}
        className={cn(
          'group/dialog bg-background data-[open]:animate-in data-[open]:ease-enter data-[open]:duration-(--duration-base) data-[closed]:animate-out data-[closed]:ease-exit data-[closed]:duration-(--duration-fast) data-[closed]:fade-out-0 data-[open]:fade-in-0 data-[closed]:zoom-out-95 data-[open]:zoom-in-95 fixed top-[50%] left-[50%] z-modal grid w-full max-w-[calc(100%-2rem)] translate-x-[-50%] translate-y-[-50%] gap-4 rounded-xl border p-6 shadow-lg xs:max-w-(--container-prose)',
          className,
        )}
        {...props}
      >
        {children}
        {showCloseButton ? (
          <BaseDialog.Close
            data-slot="dialog-close"
            className="ring-offset-background focus-visible:ring-ring data-[open]:bg-accent data-[open]:text-muted-foreground absolute top-2 end-2 inline-flex size-11 items-center justify-center rounded-md opacity-70 transition-opacity hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-hidden disabled:pointer-events-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"
          >
            <XIcon />
            <span className="sr-only">{closeLabel}</span>
          </BaseDialog.Close>
        ) : null}
      </BaseDialog.Popup>
    </DialogPortal>
  );
}

function DialogHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="dialog-header"
      className={cn(
        // Clear the 44px close button only when DialogContent renders one.
        'flex flex-col gap-2 text-center xs:text-start group-data-[close-button]/dialog:px-8 xs:group-data-[close-button]/dialog:ps-0',
        className,
      )}
      {...props}
    />
  );
}

function DialogFooter({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        'flex flex-col-reverse gap-2 xs:flex-row xs:justify-end',
        className,
      )}
      {...props}
    />
  );
}

function DialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof BaseDialog.Title>) {
  return (
    <BaseDialog.Title
      data-slot="dialog-title"
      className={cn('text-lg leading-none font-semibold', className)}
      {...props}
    />
  );
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof BaseDialog.Description>) {
  return (
    <BaseDialog.Description
      data-slot="dialog-description"
      className={cn('text-muted-foreground text-sm', className)}
      {...props}
    />
  );
}

/* ─────────────────────────────────────────────────────────────────
 * DialogCompose — convenience composition.
 *
 * Wraps the canonical Root → Trigger → Portal → Overlay → Content tree
 * in one component. Eliminates the per-page boilerplate that's identical
 * across 90% of dialog call-sites.
 *
 *   <DialogCompose
 *     trigger={<Button>Open</Button>}
 *     title="Are you sure?"
 *     description="This action cannot be undone."
 *     footer={
 *       <>
 *         <DialogClose render={<Button variant="outline">Cancel</Button>} />
 *         <Button onClick={handleConfirm}>Confirm</Button>
 *       </>
 *     }
 *   >
 *     Optional extra body content here.
 *   </DialogCompose>
 *
 * For per-part customisation (custom Overlay opacity, different
 * positioning), fall back to the compositional API.
 * ──────────────────────────────────────────────────────────────── */
interface DialogComposeProps {
  /** Element that opens the dialog. Typically a Button. */
  trigger: React.ReactNode;
  /** Open state — controlled. Omit for uncontrolled. */
  open?: boolean;
  /** Change handler for `open`. */
  onOpenChange?: (open: boolean) => void;
  /** Dialog title — required for ARIA labelling. */
  title: React.ReactNode;
  /** Optional one-line description under the title. */
  description?: React.ReactNode;
  /** Optional content under the description. */
  children?: React.ReactNode;
  /** Optional footer row — typically Cancel + Confirm buttons. */
  footer?: React.ReactNode;
  /** Override the Content className (size, padding). */
  className?: string;
}

function DialogCompose({
  trigger,
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  className,
}: DialogComposeProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger render={trigger as React.ReactElement} />
      {/*
        No `DialogPortal` / `DialogOverlay` wrapper here — `DialogContent`
        mounts both itself.
        Wrapping them again rendered TWO backdrops, so the page behind a
        `DialogCompose` was roughly twice as dark as behind the hand-composed
        tree the docs show. The same component, two appearances, decided by
        which API you reached for. `sheet.tsx` had this verbatim; `alert-dialog`
        was checked and is clean.
      */}
      <DialogContent className={className}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? (
            <DialogDescription>{description}</DialogDescription>
          ) : null}
        </DialogHeader>
        {children}
        {footer ? <DialogFooter>{footer}</DialogFooter> : null}
      </DialogContent>
    </Dialog>
  );
}

// Attach Compose for dotted access (`<Dialog.Compose ...>`) alongside the
// standalone `DialogCompose` export. Object.assign mutates the function
// reference in place so internal usage of `Dialog` keeps working; the
// type cast tells TypeScript that the dotted member exists.
const DialogWithDot = Object.assign(Dialog, {
  Compose: DialogCompose,
}) as typeof Dialog & { Compose: typeof DialogCompose };

export {
  DialogWithDot as Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
  DialogCompose,
};
export type { DialogComposeProps };
