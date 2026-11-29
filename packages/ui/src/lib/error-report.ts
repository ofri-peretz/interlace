/**
 * @interlace/ui: `reportError`, the one function every caught failure goes through.
 *
 *   import { reportError } from '@interlace/ui/error-report';
 *
 *   try { await save(draft); } catch (error) { reportError(error, 'checkout: save'); }
 *
 * It builds a typed report, keeps the last few in memory, and hands each to a reporter. The
 * default reporter is a development console line and nothing else: no report leaves the device
 * unless the app calls `setReporter` with a function of its own. Nothing here calls `fetch`.
 *
 *   setReporter((report) => crashService.capture(report));   // the whole vendor seam
 *   void installErrorLog(store);                              // keep the last reports on the device
 *   installGlobalHandlers();                                  // browser: error + unhandledrejection
 *
 * This file is every name in one import, and so it is the heaviest way in. It stays so that
 * `import { ... } from '@interlace/ui/error-report'` keeps working. For a first page load import
 * the small half instead, from `error-report-core` (`reportError`, `installGlobalHandlers`,
 * `setReporter`), and the rest only where it is used, from `error-report-model` (`installErrorLog`,
 * `restoreRecent`, `subscribeErrors`, `formatReports`, the fallback copy). `createErrorLog()` makes
 * another log for a test or for an app that wants two. See `ErrorFallback` for the screen.
 */

export * from './error-report-core.js';
export * from './error-report-model.js';
