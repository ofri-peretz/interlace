export const UNAVAILABLE = "unavailable";

const compact = new Intl.NumberFormat("en", {
  notation: "compact",
  maximumFractionDigits: 1,
});
const whole = new Intl.NumberFormat("en");

export const fmtCount = (n: number | null | undefined): string =>
  n == null ? UNAVAILABLE : whole.format(n);
export const fmtCompact = (n: number | null | undefined): string =>
  n == null ? UNAVAILABLE : compact.format(n);
export const fmtPct = (n: number | null | undefined): string =>
  n == null ? UNAVAILABLE : `${n > 0 ? "+" : ""}${n.toFixed(1)}%`;
export const fmtBytes = (n: number | null | undefined): string =>
  n == null ? UNAVAILABLE : n < 1024 ? `${n} B` : `${(n / 1024).toFixed(1)} kB`;
/** `0.12` -> `120 ms`, `3.4` -> `3.4 s`, `42.1` -> `42 s`. */
export const fmtSeconds = (s: number): string =>
  s < 1 ? `${Math.round(s * 1000)} ms` : `${s.toFixed(s < 10 ? 1 : 0)} s`;
export const fmtDate = (iso: string | null | undefined): string =>
  iso ? iso.slice(0, 10) : UNAVAILABLE;

const dayFmt = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});
const monthFmt = new Intl.DateTimeFormat("en", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
/** Chart slots: `2026-12-05` -> `Dec 5, 2026`, `2026-12` -> `Dec 2026`, `2026` as is. */
export const fmtSlot = (t: string): string =>
  t.length === 4
    ? t
    : t.length === 7
      ? monthFmt.format(new Date(`${t}-01T00:00:00Z`))
      : dayFmt.format(new Date(`${t}T00:00:00Z`));
