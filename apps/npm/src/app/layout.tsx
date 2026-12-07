import type { Metadata } from "next";
import type { ReactNode } from "react";
import { THEME_SCRIPT } from "@interlace/ui/theme-script";
import { Shell } from "@/components/shell";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "npm insights", template: "%s | npm insights" },
  description:
    "Compare npm packages by weekly downloads, bundle size and maintenance. Every number names its source.",
  metadataBase: new URL("https://npm.interlace.tools"),
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-dvh bg-background text-foreground antialiased">
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
