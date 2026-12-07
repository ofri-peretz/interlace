import { fmtBytes, fmtPct } from "@/lib/format";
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

const staticBadge = (label: string, msg: string, color: string): string =>
  `https://img.shields.io/badge/${esc(label)}-${esc(msg)}-${color}`;

/**
 * README badges for a package. Downloads is shields.io's live npm badge. Sizes are static badges
 * pinned to a version: shields' bundlephobia badge is rate-limited upstream for every package
 * (checked 2026-12-07), and a size only changes with a release.
 * ponytail: momentum is a dated snapshot; a live one needs a runtime (PRINCIPLES 1).
 */
export function readmeBadges(
  name: string,
  bundle: { version: string; size: number; gzip: number } | null,
  trend: { label: MomentumLabel; g4: number | null } | null,
  today: Date,
): ReadmeBadge[] {
  const href = SITE + packageHref(name);
  const out: ReadmeBadge[] = [];
  if (bundle) {
    out.push(
      {
        label: `Minified size (${bundle.version})`,
        src: staticBadge(
          `min ${bundle.version}`,
          fmtBytes(bundle.size),
          "blue",
        ),
        href,
      },
      {
        label: `Gzipped size (${bundle.version})`,
        src: staticBadge(
          `minzip ${bundle.version}`,
          fmtBytes(bundle.gzip),
          "blue",
        ),
        href,
      },
    );
  }
  // npm names are URL-safe; shields takes scoped names as @scope/pkg paths.
  out.push({
    label: "Weekly downloads",
    src: `https://img.shields.io/npm/dw/${name}`,
    href,
  });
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
      src: staticBadge(`momentum ${month}`, msg, MOMENTUM_COLOR[trend.label]),
      href,
    });
  }
  return out;
}

export const badgeMarkdown = (b: ReadmeBadge): string =>
  `[![${b.label}](${b.src})](${b.href})`;
export const badgeHtml = (b: ReadmeBadge): string =>
  `<a href="${b.href}"><img alt="${b.label}" src="${b.src}"></a>`;
