import type { ReactNode } from "react";
import Link from "next/link";
import { Container } from "@interlace/ui/container";
import { Cluster } from "@interlace/ui/stack";
import { ThemeSchemeToggle } from "@interlace/ui/theme-switcher";
import { Typography } from "@interlace/ui/typography";

export function Shell({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="border-b border-border">
        <Container size="wide" className="py-3">
          <Cluster justify="between">
            <Link href="/" className="font-heading font-semibold">
              npm insights
            </Link>
            <ThemeSchemeToggle />
          </Cluster>
        </Container>
      </header>
      <main>
        <Container size="wide" className="py-8">
          {children}
        </Container>
      </main>
      <footer className="border-t border-border">
        <Container size="wide" className="py-6">
          <Typography variant="caption" tone="muted">
            Downloads are counts of package fetches, not users: CI runs and
            mirrors count too. Every figure names its source, and a figure that
            could not be fetched reads &quot;unavailable&quot;, never 0. Part of{" "}
            <a
              className="underline underline-offset-2"
              href="https://interlace.tools"
            >
              Interlace
            </a>
            .
          </Typography>
        </Container>
      </footer>
    </>
  );
}
