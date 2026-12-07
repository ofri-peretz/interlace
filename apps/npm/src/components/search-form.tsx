"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@interlace/ui/button";
import { Input } from "@interlace/ui/input";
import { Label } from "@interlace/ui/label";
import { Cluster, Stack } from "@interlace/ui/stack";
import { Typography } from "@interlace/ui/typography";
import { MAX_COMPARE, searchTarget } from "@/lib/params";

export function SearchForm({ initial = "" }: { initial?: string }) {
  const router = useRouter();
  const [value, setValue] = useState(initial);
  const [invalid, setInvalid] = useState(false);

  function submit(event: FormEvent) {
    event.preventDefault();
    const target = searchTarget(value);
    setInvalid(target === null);
    if (target) router.push(target);
  }

  return (
    <form onSubmit={submit} noValidate>
      <Stack gap="xs">
        <Label htmlFor="search">
          Package name, or up to {MAX_COMPARE} separated by commas
        </Label>
        <Cluster align="start">
          <div className="min-w-60 flex-1">
            <Input
              id="search"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="react, vue, svelte"
              autoComplete="off"
              spellCheck={false}
              aria-invalid={invalid || undefined}
              aria-describedby={invalid ? "search-error" : undefined}
            />
          </div>
          <Button type="submit">Look up</Button>
        </Cluster>
        {invalid && (
          <Typography
            id="search-error"
            variant="ui-sm"
            tone="destructive"
            role="alert"
          >
            Enter at least one valid npm package name.
          </Typography>
        )}
      </Stack>
    </form>
  );
}
