---
'@interlace/ui': minor
---

A new `browserslist` registry item installs the browser floor (Safari and iOS 16.4, Chrome and Edge 111, Firefox 128, Samsung Internet 22) as a project-root `.browserslistrc`, so your autoprefixer, lightningcss and bundler target the same browsers our CSS is checked against. A lock now fails any shipped stylesheet that uses a CSS feature the floor lacks outside `@supports`; headings keep `text-wrap: balance` as an enhancement that older browsers skip.

Components: browserslist
