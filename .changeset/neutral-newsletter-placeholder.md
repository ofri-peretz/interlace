---
"@interlace/ui": patch
---

`NewsletterForm`'s email placeholder defaults to `you@example.com` instead of the library's own domain, so a consumer's form no longer shows `interlace.tools` unless it passes `emailPlaceholder`.

Components: newsletter-form
