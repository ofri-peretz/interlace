/**
 * @interlace/ui — topbar row item
 *
 * The class string shared by Topbar (a server component) and TopbarNav (a
 * client one). It lives in its own module without "use client": a server
 * module that imports a plain value from a client module gets a client
 * reference, not the string, and every class built from it is lost.
 */

/**
 * Every row item, link or trigger, is the same padded box, so the hover pill
 * and the focus ring both frame the words with room to spare and never touch
 * them. The ring sits 2px outside the box on the page colour.
 */
export const TOPBAR_ROW_ITEM =
  "relative inline-flex min-h-control items-center gap-2 rounded-md px-2 py-2 text-sm whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";
