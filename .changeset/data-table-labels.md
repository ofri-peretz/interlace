---
"@interlace/ui": minor
---

DataTable can be translated. A new `labels` prop takes every fixed word it writes or speaks: the page and row checkbox names, the sort button and caption sentences, the selection count, Clear selection, Retry, the empty text, the loading name and the pager's words. Sentences that carry a value are functions (`sortBy: (column, direction) => …`), so word order and plurals stay the translator's. Pass only the words to change; every default is the English it had. `DATA_TABLE_LABELS` and the `DataTableLabels` type are exported, and `sortActionLabel`, `sortStateLabel` and `selectionMessage` take the labels as an optional last argument.

Components: data-table
