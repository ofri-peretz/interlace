'use client';
import { useEffect, useState } from 'react';

/** Run `load(key)` whenever `key` changes; an empty key loads nothing. `load` must be a stable module-level function. */
export function useAsync<T>(
  key: string,
  load: (key: string) => Promise<T>,
): { data: T | null; loading: boolean } {
  const [state, setState] = useState<{ key: string; data: T | null }>({
    key: '',
    data: null,
  });
  useEffect(() => {
    if (!key) return;
    let live = true;
    load(key).then((data) => live && setState({ key, data }));
    return () => {
      live = false;
    };
  }, [key, load]);
  return {
    data: state.key === key ? state.data : null,
    loading: state.key !== key,
  };
}
