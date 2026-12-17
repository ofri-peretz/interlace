"use client";

/**
 * @interlace/ui — AuthorizeTemplate
 *
 * The consent page of an OAuth-style hand-off: an app asks to act for the
 * signed-in account. It shows who is signing in, where the access applies
 * (organisation + project selects, each with a slot for a "create" action),
 * what is granted (`ScopeMatrix`), where the browser goes next, and
 * Cancel / Authorize.
 *
 * ## Anatomy
 *
 *   AuthorizeTemplate                   (Container prose — data-slot="authorize-template")
 *     ├─ logo + h1 + account line
 *     ├─ Select × 2                     (organisation, project; + create slots)
 *     ├─ ScopeMatrix
 *     ├─ redirect note                  (data-slot="authorize-redirect")
 *     └─ Cancel · Authorize
 *
 * ## MIN_VIEWPORT — 320
 *
 * One column in a `prose` container; buttons stack full-width on phones.
 *
 * | Rule | Concept                  | Where in this file                                  |
 * | ---- | ------------------------ | --------------------------------------------------- |
 * | R5   | data-testid required     | `'data-testid'`; parts derive `{id}-{part}`         |
 * | R6   | data-slot per part       | authorize-template / -redirect / -actions           |
 * | R9   | onXxxChange              | `onOrgChange`, `onProjectChange`, `onScopeChange`   |
 * | R11  | Slots are ReactNode      | `logo`, `account`, `orgAction`, `projectAction`     |
 * | R12  | Reuse primitives         | `Select`, `ScopeMatrix`, `Button`, `Container`      |
 * | R21  | Layout is a system       | `Container size="prose"`                            |
 */

import * as React from "react";

import { cn } from "../lib/cn.js";
import {
  ScopeMatrix,
  type ScopeGroup,
  type ScopeLevel,
} from "../patterns/scope-matrix.js";
import { Button } from "../primitives/button.js";
import { Container } from "../primitives/container.js";
import { SectionBoundary } from "../primitives/section-boundary.js";
import { Skeleton } from "../primitives/skeleton.js";
import { Stack } from "../primitives/stack.js";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../primitives/select.js";

export const MIN_VIEWPORT = 320 as const;

export interface AuthorizeOption {
  value: string;
  label: string;
}

export interface AuthorizeTemplateProps extends Omit<
  React.ComponentPropsWithoutRef<"div">,
  "title" | "onChange"
> {
  "data-testid": string;
  logo?: React.ReactNode;
  title: React.ReactNode;
  /** "Signed in as …" line. */
  account?: React.ReactNode;
  orgLabel?: string;
  orgs: readonly AuthorizeOption[];
  org?: string;
  onOrgChange?: (org: string) => void;
  /** Sits under the organisation select, e.g. a "Create organisation" link. */
  orgAction?: React.ReactNode;
  projectLabel?: string;
  projects: readonly AuthorizeOption[];
  project?: string;
  onProjectChange?: (project: string) => void;
  projectAction?: React.ReactNode;
  groups: readonly ScopeGroup[];
  scope?: Readonly<Record<string, ScopeLevel>>;
  defaultScope?: Readonly<Record<string, ScopeLevel>>;
  onScopeChange?: (scope: Record<string, ScopeLevel>) => void;
  /** Where the browser goes after Authorize. */
  redirectNote?: React.ReactNode;
  onAuthorize?: () => void;
  onCancel?: () => void;
  authorizeLabel?: string;
  cancelLabel?: string;
}

function Field({
  id,
  label,
  options,
  value,
  onChange,
  action,
  testId,
}: {
  id: string;
  label: string;
  options: readonly AuthorizeOption[];
  value?: string;
  onChange?: (v: string) => void;
  action?: React.ReactNode;
  testId: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <Select
        items={options as AuthorizeOption[]}
        value={value}
        onValueChange={(v) => onChange?.(v as string)}
      >
        <SelectTrigger id={id} data-testid={testId}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {action ? <div className="text-sm">{action}</div> : null}
    </div>
  );
}

function AuthorizeTemplate({
  logo,
  title,
  account,
  orgLabel = "Organisation",
  orgs,
  org,
  onOrgChange,
  orgAction,
  projectLabel = "Project",
  projects,
  project,
  onProjectChange,
  projectAction,
  groups,
  scope,
  defaultScope,
  onScopeChange,
  redirectNote,
  onAuthorize,
  onCancel,
  authorizeLabel = "Authorize",
  cancelLabel = "Cancel",
  className,
  "data-testid": testId,
  ...props
}: AuthorizeTemplateProps) {
  const uid = React.useId();
  return (
    <Container size="prose" className={cn("py-16", className)}>
      <div
        data-slot="authorize-template"
        data-testid={testId}
        data-min-viewport={String(MIN_VIEWPORT)}
        className="flex flex-col gap-6"
        {...props}
      >
        <SectionBoundary name="authorize-header" skeletonVariant="page-header">
          <header className="flex flex-col items-center gap-2 text-center">
            {logo}
            <h1 className="text-2xl font-semibold tracking-tight text-balance">
              {title}
            </h1>
            {account ? (
              <p className="text-sm text-muted-foreground">{account}</p>
            ) : null}
          </header>
        </SectionBoundary>
        <SectionBoundary
          name="authorize-access"
          skeletonVariant="newsletter-form"
        >
          <Field
            id={`${uid}-org`}
            label={orgLabel}
            options={orgs}
            value={org}
            onChange={onOrgChange}
            action={orgAction}
            testId={`${testId}-org`}
          />
          <Field
            id={`${uid}-project`}
            label={projectLabel}
            options={projects}
            value={project}
            onChange={onProjectChange}
            action={projectAction}
            testId={`${testId}-project`}
          />
          <ScopeMatrix
            data-testid={`${testId}-scope`}
            groups={groups}
            value={scope}
            defaultValue={defaultScope}
            onValueChange={onScopeChange}
          />
        </SectionBoundary>
        {redirectNote ? (
          <p
            data-slot="authorize-redirect"
            className="text-sm text-muted-foreground"
          >
            {redirectNote}
          </p>
        ) : null}
        <div
          data-slot="authorize-actions"
          className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"
        >
          <Button
            variant="outline"
            data-testid={`${testId}-cancel`}
            onClick={onCancel}
          >
            {cancelLabel}
          </Button>
          <Button data-testid={`${testId}-authorize`} onClick={onAuthorize}>
            {authorizeLabel}
          </Button>
        </div>
      </div>
    </Container>
  );
}

function AuthorizeTemplateSkeleton({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="authorize-template-skeleton"
      data-min-viewport={String(MIN_VIEWPORT)}
      role="status"
      aria-busy="true"
      aria-label="Loading…"
      className={cn("py-16", className)}
      {...props}
    >
      <Container size="prose">
        <Stack gap="lg">
          <Skeleton variant="page-header" label={null} />
          <Skeleton variant="newsletter-form" label={null} />
          <Skeleton variant="text" label={null} />
        </Stack>
      </Container>
    </div>
  );
}
AuthorizeTemplateSkeleton.displayName = "AuthorizeTemplateSkeleton";
AuthorizeTemplate.Skeleton = AuthorizeTemplateSkeleton;

export { AuthorizeTemplate };
