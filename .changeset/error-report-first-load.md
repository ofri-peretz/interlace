---
'@interlace/ui': minor
---

`reportError` no longer costs a page the whole error log. The small half (the report, the ring of recent reports, the flood rule, `installGlobalHandlers`) is its own entry, `@interlace/ui/error-report-core`, 992 B gzipped against 1,412 B before; listeners, restore, `installErrorLog`, `formatReports` and the fallback copy stay in `@interlace/ui/error-report-model`, imported only where used. `@interlace/ui/error-report` still exports every name it did. `createErrorLog` is unchanged; `extendErrorLog` and `createCoreLog` are new. A test bundles the first-load path and fails above 1,000 B gzipped. No new dependency for consumers, no network call.

Components: error-report, error-report-core, error-report-log-model, error-report-model, use-recent-errors, error-fallback
