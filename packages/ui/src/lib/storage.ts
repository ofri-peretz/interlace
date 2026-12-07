/**
 * @interlace/ui — storage
 *
 * `localStorage` / `sessionStorage` that never throws: absent on the server,
 * blocked by privacy settings, full, or disabled in a sandboxed frame all read
 * as `null` and write as a no-op.
 */

/** Which Web Storage area to use. */
export type StorageArea = 'local' | 'session';

// Reaching either area can throw (no window, storage blocked); the callers' try reads that as
// "unavailable".
const area = (which: StorageArea): Storage =>
  which === 'local' ? window.localStorage : window.sessionStorage;

/**
 * The stored string for `key`, or `null` when missing or unreadable.
 *
 * @example
 * ```ts
 * const saved = readStorage('theme') ?? 'system';
 * ```
 */
export function readStorage(key: string, which: StorageArea = 'local'): string | null {
  try {
    return area(which).getItem(key);
  } catch {
    return null;
  }
}

/**
 * Stores `value` under `key`; `null` removes it. Returns whether it stuck.
 *
 * @example
 * ```ts
 * writeStorage('theme', 'dark');
 * writeStorage('theme', null); // forget
 * ```
 */
export function writeStorage(
  key: string,
  value: string | null,
  which: StorageArea = 'local',
): boolean {
  try {
    const s = area(which);
    if (value === null) s.removeItem(key);
    else s.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}
