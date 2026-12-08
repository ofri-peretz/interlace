---
"@interlace/ui": patch
---

All spacing now sits on a strict 8px grid: odd Tailwind steps (4px, 12px, 20px…) round up to the next 8px step, and CSS declarations follow. AlertDialog and HoverCard read spacing tokens nothing defined, so they rendered with no padding; they now pad by 24px and 16px. AlertDialog's gap drops to 16px so its content sits closer together than it does to the edge, and Sheet's header and footer pad by 24px like the other modals.

Components: alert-dialog, hover-card, sheet, dialog, popover, dropdown-menu, context-menu, toggle, combobox
Kind: Fix
