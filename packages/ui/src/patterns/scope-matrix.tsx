"use client";

/**
 * @interlace/ui — ScopeMatrix
 *
 * The permission step of a consent screen: one row per group of permissions,
 * each with a No access / Read / Write choice. A row says how many
 * permissions it holds and opens to list them, so a reader can see what
 * "Write" on a group means before granting it. "Expand all" opens every row.
 *
 * ## Anatomy
 *
 *   ScopeMatrix                         (div — data-slot="scope-matrix")
 *     ├─ header                         (data-slot="scope-matrix-header": "Expand all" / "Collapse all")
 *     └─ ul > li × n                    (data-slot="scope-matrix-group", data-level)
 *         ├─ button                     (data-slot="scope-matrix-toggle", aria-expanded: label + count)
 *         ├─ ToggleGroup                (data-slot="scope-matrix-level": No access / Read / Write)
 *         └─ ul                         (data-slot="scope-matrix-details", when open: one li per permission)
 *
 * ## State
 *
 * `value` is a record of group id → `'none' | 'read' | 'write'`, controlled
 * with `value` + `onValueChange` or left to `defaultValue`. A group missing
 * from the record is `none`. The level choice is a single choice: pressing
 * the active level again keeps it.
 *
 * ## Keyboard
 *
 * | Key           | Action                                              |
 * | ------------- | --------------------------------------------------- |
 * | Tab           | Row toggle, then that row's level choices           |
 * | Enter / Space | Open or close a row; choose a level                 |
 *
 * ## MIN_VIEWPORT — 320
 *
 * The level choice drops under the row label on phones and sits beside it
 * from `sm`.
 *
 * ## API parity
 *
 * `ToggleGroup` (Base UI) is the segmented control; this file adds no new
 * widget. Words (levels, count, expand) come from `labels` so a product
 * can translate or rename them.
 *
 * | Rule | Concept                  | Where in this file                                  |
 * | ---- | ------------------------ | --------------------------------------------------- |
 * | R4   | Extends native el        | `div` props                                         |
 * | R5   | data-testid required     | `'data-testid'`; parts derive `{id}-{part}`         |
 * | R6   | data-slot per part       | scope-matrix / -header / -group / -toggle / -level  |
 * | R9   | onXxxChange              | `onValueChange(value)`                              |
 * | R12  | Reuse primitives         | `ToggleGroup`, `Toggle`, `Button`                   |
 * | R14  | Controlled + uncontrolled| `value` + `defaultValue`                            |
 * | R19  | Tokens only              | semantic colour tokens                              |
 */

import * as React from "react";
import { ChevronRight } from "lucide-react";

import { cn } from "../lib/cn.js";
import { Button } from "../primitives/button.js";
import { Toggle, ToggleGroup } from "../primitives/toggle.js";

export const MIN_VIEWPORT = 320 as const;

export type ScopeLevel = "none" | "read" | "write";

export interface ScopePermission {
  id: string;
  label: React.ReactNode;
}

export interface ScopeGroup {
  /** Stable key; the key of `value`. */
  id: string;
  label: React.ReactNode;
  /** Listed when the row is open; the row's count is its length. */
  permissions?: readonly ScopePermission[];
}

export interface ScopeMatrixLabels {
  none: string;
  read: string;
  write: string;
  expandAll: string;
  collapseAll: string;
  count: (n: number) => string;
}

const DEFAULT_LABELS: ScopeMatrixLabels = {
  none: "No access",
  read: "Read",
  write: "Write",
  expandAll: "Expand all",
  collapseAll: "Collapse all",
  count: (n) => `${n} ${n === 1 ? "permission" : "permissions"}`,
};

const LEVELS: readonly ScopeLevel[] = ["none", "read", "write"];

export interface ScopeMatrixProps extends Omit<
  React.ComponentPropsWithoutRef<"div">,
  "children" | "defaultValue" | "onChange"
> {
  "data-testid": string;
  groups: readonly ScopeGroup[];
  /** Level per group id. @default undefined */
  value?: Readonly<Record<string, ScopeLevel>>;
  /** Starting levels when uncontrolled. @default {} */
  defaultValue?: Readonly<Record<string, ScopeLevel>>;
  onValueChange?: (value: Record<string, ScopeLevel>) => void;
  /** Words for levels, count and expand. */
  labels?: Partial<ScopeMatrixLabels>;
}

export function ScopeMatrix({
  groups,
  value,
  defaultValue,
  onValueChange,
  labels,
  className,
  "data-testid": testId,
  ...props
}: ScopeMatrixProps) {
  const words = { ...DEFAULT_LABELS, ...labels };
  const [inner, setInner] = React.useState<
    Readonly<Record<string, ScopeLevel>>
  >(defaultValue ?? {});
  const levels = value ?? inner;
  const [open, setOpen] = React.useState<ReadonlySet<string>>(new Set());
  const expandable = groups.filter((g) => g.permissions?.length);
  const allOpen =
    expandable.length > 0 && expandable.every((g) => open.has(g.id));

  const choose = (id: string, level: ScopeLevel) => {
    const next = { ...levels, [id]: level };
    if (value === undefined) setInner(next);
    onValueChange?.(next);
  };
  const toggle = (id: string) =>
    setOpen((set) => {
      const next = new Set(set);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <div
      data-slot="scope-matrix"
      data-testid={testId}
      data-min-viewport={String(MIN_VIEWPORT)}
      className={cn("flex flex-col gap-2", className)}
      {...props}
    >
      {expandable.length > 0 ? (
        <div data-slot="scope-matrix-header" className="flex justify-end">
          <Button
            variant="ghost"
            size="sm"
            data-testid={`${testId}-expand-all`}
            onClick={() =>
              setOpen(
                allOpen ? new Set() : new Set(expandable.map((g) => g.id)),
              )
            }
          >
            {allOpen ? words.collapseAll : words.expandAll}
          </Button>
        </div>
      ) : null}
      <ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
        {groups.map((group) => {
          const level = levels[group.id] ?? "none";
          const count = group.permissions?.length ?? 0;
          const isOpen = open.has(group.id) && count > 0;
          const detailsId = `${testId}-${group.id}-details`;
          const head = (
            <>
              <span className="flex flex-col text-start">
                <span className="text-sm font-medium">{group.label}</span>
                {count > 0 ? (
                  <span className="text-xs text-muted-foreground">
                    {words.count(count)}
                  </span>
                ) : null}
              </span>
            </>
          );
          return (
            <li
              key={group.id}
              data-slot="scope-matrix-group"
              data-testid={`${testId}-${group.id}`}
              data-level={level}
              className="flex flex-col gap-2 p-4"
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                {count > 0 ? (
                  <button
                    type="button"
                    data-slot="scope-matrix-toggle"
                    data-testid={`${testId}-${group.id}-toggle`}
                    aria-expanded={isOpen}
                    aria-controls={detailsId}
                    onClick={() => toggle(group.id)}
                    className="flex items-center gap-2 rounded-lg transition-[scale] duration-(--duration-fast) motion-safe:active:scale-[0.97] motion-reduce:transition-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
                  >
                    <ChevronRight
                      aria-hidden
                      className="size-4 shrink-0 text-muted-foreground transition-transform duration-(--duration-base) ease-move motion-reduce:transition-none aria-expanded:rotate-90 data-[open=true]:rotate-90"
                      data-open={isOpen}
                    />
                    {head}
                  </button>
                ) : (
                  <div className="flex items-center gap-2 ps-6">{head}</div>
                )}
                <ToggleGroup
                  data-slot="scope-matrix-level"
                  data-testid={`${testId}-${group.id}-level`}
                  aria-label={
                    typeof group.label === "string" ? group.label : group.id
                  }
                  value={[level]}
                  onValueChange={(next: string[]) => {
                    const picked = next[0] as ScopeLevel | undefined;
                    if (picked) choose(group.id, picked);
                  }}
                  className="gap-2"
                >
                  {LEVELS.map((l) => (
                    <Toggle
                      key={l}
                      value={l}
                      variant="outline"
                      size="sm"
                      data-testid={`${testId}-${group.id}-${l}`}
                    >
                      {words[l]}
                    </Toggle>
                  ))}
                </ToggleGroup>
              </div>
              {isOpen ? (
                <ul
                  id={detailsId}
                  data-slot="scope-matrix-details"
                  className="flex flex-col gap-2 ps-6 text-sm text-muted-foreground"
                >
                  {group.permissions?.map((p) => (
                    <li
                      key={p.id}
                      className="flex items-center justify-between gap-4"
                    >
                      <span>{p.label}</span>
                      <span className="text-xs">{words[level]}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
