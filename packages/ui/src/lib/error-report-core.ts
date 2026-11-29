/**
 * @interlace/ui: `reportError`, the one function every caught failure goes through, and the
 * little the first page load needs to make "nothing fails silently" true.
 *
 *   import { installGlobalHandlers, reportError } from '@interlace/ui/error-report-core';
 *
 *   installGlobalHandlers();                                  // browser: error + unhandledrejection
 *   try { await save(draft); } catch (error) { reportError(error, 'checkout: save'); }
 *
 * It builds a typed report, keeps the last few in memory, and hands each to a reporter. The
 * default reporter is a development console line and nothing else: no report leaves the device
 * unless the app calls `setReporter` with a function of its own. Nothing here calls `fetch`.
 *
 * This is the lean entry point: the default log and nothing that only a diagnostics screen needs.
 * Listening (`subscribeErrors`, `useRecentErrors`), keeping reports on the device
 * (`installErrorLog`, `restoreRecent`) and the text of a diagnostics screen (`formatReports`) are
 * in `error-report-model`. `error-report` re-exports every name for the imports that predate the
 * split, at the price of all of them.
 */

import {
  DEFAULT_COALESCE_MS,
  DEFAULT_LIMITS,
  DEFAULT_MAX,
  attachGlobalHandlers,
  buildReport,
  createCoreLog,
  defaultMakeId,
  type ErrorLogCore,
} from './error-report-log-model.js';

export * from './error-report-log-model.js';

/** The module's own small log: the one `reportError` writes to. `defaultErrorLog` is the same log, whole. */
export const coreErrorLog: ErrorLogCore = /* @__PURE__ */ createCoreLog({
  max: DEFAULT_MAX,
  coalesceMs: DEFAULT_COALESCE_MS,
  now: () => Date.now(),
  makeId: defaultMakeId,
  build: (error, where, fatal, meta) => buildReport(error, where, fatal, meta, DEFAULT_LIMITS),
});

export const reportError: ErrorLogCore['report'] = (error, where, fatal) =>
  coreErrorLog.report(error, where, fatal);
export const recentErrors: ErrorLogCore['recent'] = () => coreErrorLog.recent();
export const setReporter: ErrorLogCore['setReporter'] = (next) => coreErrorLog.setReporter(next);

/**
 * Report `error` and `unhandledrejection` on the page (or on `target`). Idempotent; returns the
 * remover. It does not call `preventDefault`, so the browser console still logs. On a server,
 * where there is no `window`, it does nothing.
 */
export function installGlobalHandlers(
  target?: Parameters<typeof attachGlobalHandlers>[0],
  log: Pick<ErrorLogCore, 'report'> = coreErrorLog,
): () => void {
  const where = target ?? (typeof window === 'undefined' ? undefined : window);
  return where ? attachGlobalHandlers(where, log) : () => undefined;
}
