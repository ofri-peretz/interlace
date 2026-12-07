"use client";
import { useState } from "react";
import { Button } from "@interlace/ui/button";
import { Stack } from "@interlace/ui/stack";
import { Typography } from "@interlace/ui/typography";
import { badgeHtml, badgeMarkdown, type ReadmeBadge } from "@/lib/badges";

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="outline"
      size="sm"
      aria-label={`Copy ${label}`}
      onClick={() =>
        navigator.clipboard.writeText(text).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        })
      }
    >
      {copied ? "Copied" : label.split(" ")[0]}
    </Button>
  );
}

/** Badge previews with copy buttons for a README. */
export function BadgesPanel({ badges }: { badges: readonly ReadmeBadge[] }) {
  return (
    <section aria-labelledby="badges-title">
      <Stack gap="sm">
        <Typography variant="h3" as="h2" id="badges-title">
          Badges
        </Typography>
        <Typography tone="muted">
          For a README. Downloads stay live (shields.io); sizes are pinned to
          this version and momentum to this month, so refresh them on release.
        </Typography>
        <ul className="flex flex-col gap-3">
          {badges.map((b) => (
            <li key={b.label} className="flex flex-wrap items-center gap-3">
              <img src={b.src} alt={b.label} height={20} className="h-5" />
              <span className="text-sm text-muted-foreground">{b.label}</span>
              <CopyButton
                text={badgeMarkdown(b)}
                label={`Markdown for ${b.label}`}
              />
              <CopyButton text={badgeHtml(b)} label={`HTML for ${b.label}`} />
            </li>
          ))}
        </ul>
      </Stack>
    </section>
  );
}
