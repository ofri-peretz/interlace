---
"@interlace/ui": patch
---

`ComboboxCompose` takes a `loading` prop. While it is set the popup says
`loadingMessage` (default "Loading…") in a polite status region, the input is
`aria-busy`, and "No results" is held back until the items arrive (ENG-13).

Components: combobox
