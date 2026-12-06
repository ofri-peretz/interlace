---
'@interlace/ui': minor
---

Every word these primitives say to a screen reader can now be translated. `DialogContent`,
`SheetContent` and `DrawerContent` take `closeLabel`; `ComboboxClear`, `PaginationPrevious`,
`PaginationNext`, `PaginationEllipsis` and `BreadcrumbEllipsis` take `label`; `SectionIndex`
takes `spokenIndex`. The English defaults are unchanged. `BreadcrumbEllipsis` hides only its
glyph now, so its label is heard. `ToastClose` names itself through `aria-label` alone. `spoken-label-lock` keeps literal words out of hidden text in primitives.

Components: dialog, sheet, drawer, toast, combobox, pagination, breadcrumb, section-index
Kind: Added
