---
"@interlace/ui": minor
---

ComboboxCompose's empty state now echoes the query (`No results for "zzz".`)
instead of a fixed "No results found.", and `emptyMessage` accepts a
`(query) => ReactNode` function (ENG-17).

Components: combobox
