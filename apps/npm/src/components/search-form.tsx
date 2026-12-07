"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Combobox,
  ComboboxChip,
  ComboboxChipRemove,
  ComboboxChips,
  ComboboxContent,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxStatus,
} from "@interlace/ui/combobox";
import { Button } from "@interlace/ui/button";
import { Label } from "@interlace/ui/label";
import { Stack } from "@interlace/ui/stack";
import { Typography } from "@interlace/ui/typography";
import { fmtCompact } from "@/lib/format";
import { searchPackages, type Suggestion } from "@/lib/npm";
import {
  MAX_COMPARE,
  isPackageName,
  parseNames,
  searchTarget,
} from "@/lib/params";

const DEBOUNCE_MS = 200;

/** Debounced typeahead; a newer query aborts the request in flight. */
function useSuggestions(query: string) {
  const [state, setState] = useState<{ q: string; list: Suggestion[] }>({
    q: "",
    list: [],
  });
  const q = query.trim().toLowerCase();
  useEffect(() => {
    if (!q) return;
    const ctl = new AbortController();
    const timer = setTimeout(() => {
      const f: typeof fetch = (url, init) =>
        fetch(url, { ...init, signal: ctl.signal });
      void searchPackages(f, q).then((list) => {
        if (!ctl.signal.aborted) setState({ q, list });
      });
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      ctl.abort();
    };
  }, [q]);
  return { list: q ? state.list : [], loading: q !== "" && state.q !== q };
}

/**
 * The package picker: chips for the packages in play, plus an input that suggests npm packages as
 * you type. Enter on typed text adds it as-is; a pasted comma list adds every name in it.
 * Without `onChange` the picks stay here until the button opens the package (one) or a comparison.
 */
export function SearchForm({
  initial = [],
  onChange,
}: {
  initial?: readonly string[];
  onChange?: (names: string[]) => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [local, setLocal] = useState<string[]>([...initial]);
  const picked = onChange ? initial : local;
  const { list, loading } = useSuggestions(query);
  const full = picked.length >= MAX_COMPARE;

  const typed = query.trim().toLowerCase();
  const byName = new Map(list.map((s) => [s.name, s]));
  const items = [
    ...(isPackageName(typed) && !byName.has(typed) ? [typed] : []),
    ...byName.keys(),
  ].filter((n) => !picked.includes(n));

  function commit(next: readonly string[]) {
    const names = parseNames(next.join(","));
    setQuery("");
    if (onChange) onChange(names);
    else setLocal(names);
  }
  const open = () => {
    const target = searchTarget(local.join(","));
    if (target) router.push(target);
  };

  return (
    <Stack gap="xs">
      <Label htmlFor="search">
        {picked.length === 0
          ? "Package name"
          : onChange && picked.length === 1
            ? `Compare ${picked[0]} with another package`
            : "Add another package"}{" "}
        (up to {MAX_COMPARE})
      </Label>
      <Combobox
        multiple
        items={items}
        filter={null}
        autoHighlight
        value={[...picked]}
        onValueChange={(next: string[]) => commit(next)}
        inputValue={query}
        onInputValueChange={(v: string) =>
          v.includes(",") ? commit([...picked, ...v.split(",")]) : setQuery(v)
        }
      >
        <ComboboxChips>
          {picked.map((name) => (
            <ComboboxChip key={name}>
              {name}
              <ComboboxChipRemove aria-label={`Remove ${name}`} />
            </ComboboxChip>
          ))}
          <ComboboxInput
            id="search"
            disabled={full}
            placeholder={
              full
                ? `${MAX_COMPARE} packages max`
                : picked.length
                  ? "Add another package…"
                  : "Search npm packages…"
            }
            className="h-7 min-w-24 flex-1 border-0 shadow-none focus-visible:ring-0"
          />
        </ComboboxChips>
        <ComboboxContent>
          <ComboboxStatus>
            {loading
              ? "Searching npm…"
              : typed && items.length === 0
                ? "No package matches that name."
                : null}
          </ComboboxStatus>
          <ComboboxList>
            {(name: string) => {
              const s = byName.get(name);
              return (
                <ComboboxItem key={name} value={name}>
                  <span className="flex min-w-0 flex-col">
                    <span className="flex items-baseline gap-2">
                      <span className="font-medium">{name}</span>
                      {s?.weekly != null && (
                        <Typography as="span" variant="ui-sm" tone="muted">
                          {fmtCompact(s.weekly)}/wk
                        </Typography>
                      )}
                    </span>
                    {s?.description && (
                      <Typography
                        as="span"
                        variant="ui-sm"
                        tone="muted"
                        className="truncate"
                      >
                        {s.description}
                      </Typography>
                    )}
                    {!s && (
                      <Typography as="span" variant="ui-sm" tone="muted">
                        Add “{name}” as typed
                      </Typography>
                    )}
                  </span>
                </ComboboxItem>
              );
            }}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
      {!onChange && local.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={open}>
            {local.length === 1
              ? `Open ${local[0]}`
              : `Compare ${local.length} packages`}
          </Button>
          {local.length === 1 && (
            <Typography as="span" variant="ui-sm" tone="muted">
              Pick another to compare them.
            </Typography>
          )}
        </div>
      )}
    </Stack>
  );
}
