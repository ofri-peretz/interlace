import { fmtPct } from "@/lib/format";
import { packageHref } from "@/lib/params";
import type { MomentumLabel } from "@/lib/series";

export const SITE = "https://npm.interlace.tools";

export interface ReadmeBadge {
  label: string;
  /** Image URL a README embeds. */
  src: string;
  /** Where the badge links to. */
  href: string;
}

const MOMENTUM_COLOR: Record<MomentumLabel, string> = {
  "Rising fast": "brightgreen",
  Rising: "green",
  Steady: "blue",
  Cooling: "orange",
  Declining: "red",
};

/** shields.io static-badge escaping: `-` and `_` double, spaces become `_`. */
const esc = (s: string): string =>
  encodeURIComponent(
    s.replace(/-/g, "--").replace(/_/g, "__").replace(/ /g, "_"),
  );

/**
 * README badges for a package. Size and downloads are shields.io's live bundlephobia and npm
 * badges, the same sources this site reads.
 * ponytail: the momentum badge is a dated snapshot; a live one needs a runtime (PRINCIPLES 1).
 */
export function readmeBadges(
  name: string,
  trend: { label: MomentumLabel; g4: number | null } | null,
  today: Date,
): ReadmeBadge[] {
  const href = SITE + packageHref(name);
  const pkg = name; // npm names are URL-safe; shields takes scoped names as @scope/pkg paths
  const out: ReadmeBadge[] = [
    {
      label: "Minified size",
      src: `https://img.shields.io/bundlephobia/min/${pkg}`,
      href,
    },
    {
      label: "Gzipped size",
      src: `https://img.shields.io/bundlephobia/minzip/${pkg}`,
      href,
    },
    {
      label: "Weekly downloads",
      src: `https://img.shields.io/npm/dw/${pkg}`,
      href,
    },
  ];
  if (trend) {
    const month = today.toLocaleString("en-US", {
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
    const msg =
      trend.g4 === null ? trend.label : `${trend.label} ${fmtPct(trend.g4)}`;
    out.push({
      label: `Momentum (snapshot, ${month})`,
      src: `https://img.shields.io/badge/${esc(`momentum ${month}`)}-${esc(msg)}-${MOMENTUM_COLOR[trend.label]}`,
      href,
    });
  }
  return out;
}

export const badgeMarkdown = (b: ReadmeBadge): string =>
  `[![${b.label}](${b.src})](${b.href})`;
export const badgeHtml = (b: ReadmeBadge): string =>
  `<a href="${b.href}"><img alt="${b.label}" src="${b.src}"></a>`;
