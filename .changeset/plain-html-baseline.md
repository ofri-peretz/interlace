---
'@interlace/ui': minor
---

A page with no Tailwind and no React can now use Interlace. `styles/page/plain.css` is opt-in with `class="interlace-plain"` on the body: it sets box-sizing, the Inter and JetBrains Mono stacks (`--font-sans` and `--font-mono` were only declared inside Tailwind's `@theme`, so `--font-body` resolved to nothing on a plain page), the heading scale, and styles for fields, buttons, fieldsets, tables and a `data-callout` note, all from existing tokens. Every rule sits in `base`, so a utility still wins.

Components: interlace-foundation
Kind: Feature
