/** Every number the site shows is a Result: a value with its source, or the reason it is unavailable. */
export interface Source {
  label: string;
  href?: string;
}

export type Result<T> =
  | { ok: true; value: T; source: Source }
  | { ok: false; reason: string; source: Source };

export type Fetch = typeof fetch;

export const ok = <T>(value: T, source: Source): Result<T> => ({
  ok: true,
  value,
  source,
});
export const fail = (reason: string, source: Source): Result<never> => ({
  ok: false,
  reason,
  source,
});

/** GET JSON; a non-2xx or network failure becomes a failed Result, never a thrown error and never a 0. */
export async function getJson<T>(
  f: Fetch,
  url: string,
  source: Source,
): Promise<Result<T>> {
  try {
    const res = await f(url, { headers: { Accept: "application/json" } });
    if (!res.ok) return fail(`HTTP ${res.status}`, source);
    return ok((await res.json()) as T, source);
  } catch (error) {
    return fail(
      error instanceof Error ? error.message : "network error",
      source,
    );
  }
}

/** Run `fn` over `items`, at most `limit` at a time, keeping order. */
export async function mapLimit<T, R>(
  items: readonly T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, worker),
  );
  return out;
}
