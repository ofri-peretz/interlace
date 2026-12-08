---
"@interlace/ui": patch
---

Map the primary state tokens (`--primary-hover`, `--primary-active`, `--primary-subtle`,
`--primary-subtle-foreground`) in the semantic tier and register them as Tailwind colours.
SheenText's default end colour, `var(--primary-active)`, pointed at nothing and now resolves.

Components: sheen-text
