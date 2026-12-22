'use client';

/**
 * @interlace/ui — ShareButtons
 *
 * A compact "share this page" cluster: one ghost button per social
 * network plus a copy-link affordance. Each share button opens its
 * network's prefilled share URL in a new tab; the copy button writes the
 * URL to the clipboard and flips its icon and label to a brief
 * confirmation state for 1.5s before resetting.
 *
 * Client component — `navigator.clipboard.writeText` and the timed
 * confirmation toggle both require a browser runtime (R25).
 *
 * ## Anatomy
 *
 *   ShareButtons                       (Cluster — data-min-viewport=320)
 *     ├─ <a>   Button variant=ghost size=sm  ("Twitter")
 *     ├─ <a>   Button variant=ghost size=sm  ("Bluesky")
 *     ├─ <a>   Button variant=ghost size=sm  ("LinkedIn")
 *     └─ <button> Button variant=ghost size=sm  ("Copy link", Copy / Check icon)
 *
 * Each network is written out. lucide ships no Twitter/X, Bluesky or LinkedIn
 * logo, and a stand-in icon names nothing to a sighted reader. The
 * `aria-label` (`"Share on Twitter"`) keeps the visible word inside it.
 *
 * ## MIN_VIEWPORT — 320
 *
 * Share-on-mobile is the dominant share path. The ghost `size=sm` button
 * meets the WCAG 2.5.5 target-size floor on a 320 CSS-px iPhone SE, and
 * the cluster wraps to a second row when the names run out of room.
 *
 * | Rule | Concept                          | Where in this file                                          |
 * | ---- | -------------------------------- | ----------------------------------------------------------- |
 * | R4   | Extends React.ComponentProps     | `React.ComponentProps<'div'> & ShareButtonsProps`           |
 * | R6   | data-slot on root                | `data-slot="share-buttons"`                                 |
 * | R7   | className merged + ...rest       | `cn(...) + {...props}` on the Cluster root                  |
 * | R8   | No isXxx; enums for variants     | `networks` is a string-union array, not booleans            |
 * | R10  | Composition seam                 | Built on Button + Cluster primitives                        |
 * | R13  | Ecosystem first                  | lucide-react icons; native `<a target="_blank">`            |
 * | R14  | Declares min viewport            | `data-min-viewport={String(MIN_VIEWPORT)}` + exported const |
 * | R18  | Tailwind only                    | Zero inline style; primitives own all visual classes        |
 * | R19  | Tokens only                      | Spacing/typography inherited from Cluster + Button          |
 * | R20  | AA contrast                      | Ghost Button hover/focus uses semantic tokens               |
 * | R25  | Client component                 | `'use client'` — clipboard + `useState` toggle              |
 * | R26  | A11y from native el              | Named by its text; copy state announces via aria-live      |
 */

import * as React from 'react';
import { Check, Copy } from 'lucide-react';

import { cn } from '../lib/cn.js';
import { copyText } from '../lib/clipboard.js';
import { useTimeout } from '../lib/timers.js';
import { Button } from '../primitives/button.js';
import { Cluster } from '../primitives/stack.js';

export const MIN_VIEWPORT = 320 as const;

export type ShareNetwork = 'twitter' | 'bluesky' | 'linkedin' | 'copy';

const DEFAULT_NETWORKS: readonly ShareNetwork[] = ['twitter', 'bluesky', 'linkedin', 'copy'];

const COPIED_RESET_MS = 1500;

type ShareButtonsProps = React.ComponentProps<'div'> & {
  /** The canonical URL being shared. */
  url: string;
  /** Page / post title — used as prefilled share text. */
  title: string;
  /**
   * Which networks to render and in what order. Defaults to all four:
   * `['twitter', 'bluesky', 'linkedin', 'copy']`.
   */
  networks?: ReadonlyArray<ShareNetwork>;
};

function buildShareHref(
  network: Exclude<ShareNetwork, 'copy'>,
  url: string,
  title: string,
): string {
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(title);
  switch (network) {
    case 'twitter':
      return `https://twitter.com/intent/tweet?url=${u}&text=${t}`;
    case 'bluesky':
      return `https://bsky.app/intent/compose?text=${t}%20${u}`;
    case 'linkedin':
      return `https://www.linkedin.com/sharing/share-offsite/?url=${u}`;
  }
}

const NETWORK_META: Record<Exclude<ShareNetwork, 'copy'>, { name: string; label: string }> = {
  twitter: { name: 'Twitter', label: 'Share on Twitter' },
  bluesky: { name: 'Bluesky', label: 'Share on Bluesky' },
  linkedin: { name: 'LinkedIn', label: 'Share on LinkedIn' },
};

export function ShareButtons({
  className,
  url,
  title,
  networks = DEFAULT_NETWORKS,
  ...props
}: ShareButtonsProps) {
  const [copied, setCopied] = React.useState(false);
  const reset = useTimeout();

  const handleCopy = React.useCallback(async () => {
    // Silently no-op on a missing clipboard or permission denial; consumer can wrap to show a toast.
    if (!(await copyText(url))) return;
    setCopied(true);
    reset.set(() => setCopied(false), COPIED_RESET_MS);
  }, [url, reset]);

  return (
    <Cluster
      gap="xs"
      align="center"
      data-slot="share-buttons"
      data-min-viewport={String(MIN_VIEWPORT)}
      className={cn(className)}
      {...props}
    >
      {networks.map((network) => {
        if (network === 'copy') {
          const CopyIcon = copied ? Check : Copy;
          const label = copied ? 'Copied' : 'Copy link';
          return (
            <Button
              key="copy"
              type="button"
              variant="ghost"
              size="sm"
              aria-live="polite"
              data-slot="share-copy"
              data-copied={copied ? 'true' : undefined}
              onClick={handleCopy}
            >
              <CopyIcon className="size-4" aria-hidden />
              {label}
            </Button>
          );
        }
        const { name, label } = NETWORK_META[network];
        return (
          <Button
            key={network}
            variant="ghost"
            size="sm"
            aria-label={label}
            data-slot={`share-${network}`}
            render={
              <a href={buildShareHref(network, url, title)} target="_blank" rel="noreferrer" />
            }
          >
            {name}
          </Button>
        );
      })}
    </Cluster>
  );
}
