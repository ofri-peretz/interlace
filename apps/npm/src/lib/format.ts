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
export const fmtDate = (iso: string | null | undefined): string =>
  iso ? iso.slice(0, 10) : UNAVAILABLE;
