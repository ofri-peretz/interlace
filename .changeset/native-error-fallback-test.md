---
"@interlace/native": patch
---

Tooling only: the native `ErrorFallback` now has the component test its spec asked for (reports once, alert role, screen-reader focus on the title, never shows the message). The native vitest config also picks up `.test.tsx`. No shipped component changes.

Components: none
