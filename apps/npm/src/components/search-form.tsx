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
 * `onChange` defaults to opening the package page (one name) or a comparison (several).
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
  const { list, loading } = useSuggestions(query);
  const full = initial.length >= MAX_COMPARE;

  const typed = query.trim().toLowerCase();
  const byName = new Map(list.map((s) => [s.name, s]));
  const items = [
    ...(isPackageName(typed) && !byName.has(typed) ? [typed] : []),
    ...byName.keys(),
  ].filter((n) => !initial.includes(n));

  function commit(next: readonly string[]) {
    const names = parseNames(next.join(","));
    setQuery("");
    if (onChange) return onChange(names);
    const target = searchTarget(names.join(","));
    if (target) router.push(target);
  }

  return (
    <Stack gap="xs">
      <Label htmlFor="search">
        {initial.length ? "Add another package" : "Package name"} (up to{" "}
        {MAX_COMPARE})
      </Label>
      <Combobox
        multiple
        items={items}
        filter={null}
        autoHighlight
        value={[...initial]}
        onValueChange={(next: string[]) => commit(next)}
        inputValue={query}
        onInputValueChange={(v: string) =>
          v.includes(",") ? commit([...initial, ...v.split(",")]) : setQuery(v)
        }
      >
        <ComboboxChips>
          {initial.map((name) => (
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
                : initial.length
                  ? "Add another package…"
                  : "react, vue, zod…"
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
    </Stack>
  );
}
