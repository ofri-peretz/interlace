import type { ReactNode } from "react";
import { Typography } from "@interlace/ui/typography";
import type { Source } from "@/lib/result";

/** Column or stat heading with its source underneath, so no number appears without one. */
export function WithSource({
  children,
  source,
}: {
  children: ReactNode;
  source: Source;
}) {
  return (
    <span className="flex flex-col">
      <span>{children}</span>
      <Typography
        as="span"
        variant="caption"
        tone="muted"
        className="font-normal"
      >
        {source.label}
      </Typography>
    </span>
  );
}
