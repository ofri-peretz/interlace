/**
 * @interlace/ui: the rest of the rules of error reporting, as pure functions: the log's
 * listeners, `restore` and `clear` (`extendErrorLog`), rows restored from untrusted storage, the
 * device log (`installErrorLog`), the text of a diagnostics screen (`formatReports`),
 * `wrapNativeHandler` for React Native and the copy of `ErrorFallback`. The small half, which the
 * first page load needs (the report, the log, the browser handlers), is in
 * `error-report-log-model`; this file re-exports it, so every old import still works. A page
 * imports this file only where it listens, restores, formats or shows a fallback, so the first
 * load does not carry any of it. `@interlace/native` imports this file, it does not copy it.
 *
 * See `error-report-log-model` for what a report holds and what it never holds. Nothing here
 * sends anything.
 */

import {
  DEFAULT_COALESCE_MS,
  DEFAULT_MAX,
  DEFAULT_MAX_MESSAGE,
  DEFAULT_MAX_STACK_LINES,
  buildReport,
  createCoreLog,
  defaultMakeId,
  trimMessage,
  trimStack,
  type ErrorLog,
  type ErrorLogCore,
  type ErrorLogOptions,
  type ErrorReport,
  type Limits,
} from './error-report-log-model.js';
import { coreErrorLog } from './error-report-core.js';

export * from './error-report-log-model.js';

export const REDACTION_FAILED = '[redaction failed]';

/** The app's own `redact` can throw; what it was given is then replaced, never passed on. */
function guardRedact(redact: Limits['redact']): Limits['redact'] {
  if (!redact) return undefined;
  return (text) => {
    try {
      return String(redact(text));
    } catch {
      return REDACTION_FAILED;
    }
  };
}

/** `buildReport`, with the app's `redact` contained: a redactor that throws costs the text, not the report. */
export function toReport(
  error: unknown,
  where: string,
  fatal: boolean,
  meta: { id: string; at: number },
  limits: Limits,
): ErrorReport {
  return buildReport(error, where, fatal, meta, { ...limits, redact: guardRedact(limits.redact) });
}

/**
 * Rows from storage are untrusted. A row needs a finite numeric `at`, a string `where` and
 * `message`, and a boolean `fatal`; the rest is repaired (`count` 1, a fresh id) or dropped.
 */
export function parseReports(
  rows: unknown,
  makeId: () => string,
  limits: Pick<ErrorLogOptions, 'maxMessage' | 'maxStackLines'> = {},
): ErrorReport[] {
  if (!Array.isArray(rows)) return [];
  const maxMessage = limits.maxMessage ?? DEFAULT_MAX_MESSAGE;
  const maxStackLines = limits.maxStackLines ?? DEFAULT_MAX_STACK_LINES;
  const kept: ErrorReport[] = [];
  for (const row of rows as unknown[]) {
    // A row that is not an object has no `at`, `where` or `message` of its own and is dropped below.
    const r = (row ?? {}) as Record<string, unknown>;
    if (!Number.isFinite(r.at)) continue;
    if (typeof r.where !== 'string' || typeof r.message !== 'string') continue;
    if (typeof r.fatal !== 'boolean') continue;
    const report: ErrorReport = {
      id: typeof r.id === 'string' && r.id !== '' ? r.id : makeId(),
      at: r.at as number,
      where: r.where,
      message: trimMessage(r.message, maxMessage),
      fatal: r.fatal,
      count: Number.isInteger(r.count) ? Math.max(1, r.count as number) : 1,
    };
    if (typeof r.stack === 'string' && r.stack !== '') {
      report.stack = trimStack(r.stack, maxStackLines);
    }
    kept.push(report);
  }
  return kept;
}

/**
 * The whole log over a small one: adds the listeners (`subscribe`), `restore` and `clear`.
 * Restored rows are untrusted and go through `parseReports`. `core.onChange` is taken, so a core
 * is extended once.
 */
export function extendErrorLog(
  core: ErrorLogCore,
  limits: Pick<ErrorLogOptions, 'maxMessage' | 'maxStackLines'> = {},
): ErrorLog {
  const { max, makeId } = core.settings;
  const listeners = new Set<() => void>();
  core.onChange = () => {
    for (const listener of [...listeners]) {
      try {
        listener();
      } catch {
        // A listener's bug is not a reason to lose the report that woke it.
      }
    }
  };
  return {
    report: core.report,
    recent: core.recent,
    setReporter: core.setReporter,
    restore(earlier) {
      const known = new Set(core.recent().map((r) => r.id));
      const fresh = parseReports(earlier, makeId, limits).filter((r) => !known.has(r.id));
      core.replace([...fresh, ...core.recent()].slice(-max));
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    clear() {
      core.replace([]);
    },
  };
}

/** The log, with its own state. The module-level functions in `error-report.ts` wrap one of these. */
export function createErrorLog(options: ErrorLogOptions = {}): ErrorLog {
  const limits: Limits = {
    maxMessage: options.maxMessage ?? DEFAULT_MAX_MESSAGE,
    maxStackLines: options.maxStackLines ?? DEFAULT_MAX_STACK_LINES,
    redact: options.redact,
  };
  return extendErrorLog(
    createCoreLog({
      max: options.max ?? DEFAULT_MAX,
      coalesceMs: options.coalesceMs ?? DEFAULT_COALESCE_MS,
      now: options.now ?? Date.now,
      makeId: options.makeId ?? defaultMakeId,
      build: (error, where, fatal, meta) => toReport(error, where, fatal, meta, limits),
    }),
    limits,
  );
}

/** The module's own full log: the same reports as `reportError`, with listeners and restore. */
export const defaultErrorLog: ErrorLog = /* @__PURE__ */ extendErrorLog(coreErrorLog);

export const subscribeErrors: ErrorLog['subscribe'] = (listener) =>
  defaultErrorLog.subscribe(listener);
export const restoreRecent: ErrorLog['restore'] = (earlier) => defaultErrorLog.restore(earlier);

/** Reports kept on the device. `load` returns what was saved; anything it returns is untrusted. */
export interface ErrorStore {
  load(): unknown | null | Promise<unknown | null>;
  save(reports: readonly ErrorReport[]): void | Promise<void>;
}

const persistence = new WeakMap<ErrorLog, { off?: () => void }>();

/**
 * Keep the log (the default one unless you pass another) on the device. Loads what an earlier session saved, restores it (so a diagnostics
 * screen reads earlier sessions first), then saves after every change. A `load` or `save` that
 * throws or rejects is swallowed: failing to store an error must not report an error.
 *
 * It listens to the log; it does not take the reporter, so a crash service's `setReporter` and
 * the device log work together. Installing again on the same log replaces the first install.
 */
export async function installErrorLog(
  store: ErrorStore,
  log: ErrorLog = defaultErrorLog,
): Promise<void> {
  persistence.get(log)?.off?.();
  const entry: { off?: () => void } = {};
  persistence.set(log, entry);
  let earlier: unknown = null;
  try {
    earlier = await store.load();
  } catch {
    // Nothing was kept, or it could not be read: start empty.
  }
  if (persistence.get(log) !== entry) return; // a newer install took over while this one waited
  log.restore(earlier as readonly unknown[]); // untrusted: anything that is not a list restores nothing
  entry.off = log.subscribe(() => {
    try {
      Promise.resolve(store.save(log.recent())).catch(() => undefined);
    } catch {
      // Failing to store an error is not an error to report.
    }
  });
}

export interface ErrorFormatOptions {
  /** A BCP 47 tag for the time. Defaults to the device's. */
  locale?: string;
  /** An IANA zone for the time. Defaults to the device's. */
  timeZone?: string;
}

/**
 * Plain text, one line per report, oldest first: `Nov 27, 2026, 10:04 AM  route: /play  Something
 * broke (x3)`. It never includes a stack: a person shares this text.
 */
export function formatReports(
  reports: readonly ErrorReport[],
  options: ErrorFormatOptions = {},
): string {
  const time = new Intl.DateTimeFormat(options.locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: options.timeZone,
  });
  return reports
    .map((r) => {
      const message = r.message.replace(/\s+/g, ' ').trim();
      const count = r.count > 1 ? ` (x${r.count})` : '';
      return `${time.format(r.at)}  ${r.where}  ${message}${count}`;
    })
    .join('\n');
}

type NativeHandler = (error: unknown, isFatal?: boolean) => void;

/** React Native's `ErrorUtils`, as far as this needs it. */
export interface ErrorUtilsLike {
  getGlobalHandler?: () => NativeHandler | undefined;
  setGlobalHandler: (handler: NativeHandler) => void;
}

const wrapped = new WeakSet<object>();

/**
 * Route uncaught JS errors through `log`, then to the platform's own handler with the same
 * arguments, so the red screen in development and the crash in production still happen.
 * Idempotent. Without `utils` it does nothing.
 */
export function wrapNativeHandler(utils: ErrorUtilsLike | null | undefined, log: ErrorLog): void {
  if (!utils || wrapped.has(utils)) return;
  wrapped.add(utils);
  const previous = utils.getGlobalHandler?.();
  utils.setGlobalHandler((error, isFatal) => {
    log.report(error, 'uncaught', Boolean(isFatal));
    previous?.(error, isFatal);
  });
}

/* ───────────────────────── ErrorFallback copy, shared by web and native ───────────────────── */

export interface ErrorFallbackLabels {
  title: string;
  description: string;
  retry: string;
  back: string;
  /** Receives the four-character reference, not the whole id. */
  referenceLine: (reference: string) => string;
}

/** Said when the screen has no way to retry and none to leave: no instruction it cannot honour. */
const DESCRIPTIONS = {
  both: 'Try again, or go back.',
  retry: 'Try again in a moment.',
  back: 'Go back and try something else.',
  neither: 'Please come back in a moment.',
} as const;

export const DEFAULT_ERROR_FALLBACK_LABELS: ErrorFallbackLabels = {
  title: 'Something went wrong here',
  description: DESCRIPTIONS.both, // `resolveFallbackLabels` picks the one that fits the actions
  retry: 'Try again',
  back: 'Go back',
  referenceLine: (reference) => `Reference: ${reference}`,
};

/**
 * The words on a fallback. A `description` the app wrote is used as given; otherwise the default
 * names only the actions the screen actually offers.
 */
export function resolveFallbackLabels(
  labels: Partial<ErrorFallbackLabels> | undefined,
  actions: { canRetry: boolean; canBack: boolean },
): ErrorFallbackLabels {
  const key = actions.canRetry
    ? actions.canBack
      ? 'both'
      : 'retry'
    : actions.canBack
      ? 'back'
      : 'neither';
  const given = Object.fromEntries(
    Object.entries(labels ?? {}).filter(([, value]) => value !== undefined),
  );
  return { ...DEFAULT_ERROR_FALLBACK_LABELS, description: DESCRIPTIONS[key], ...given };
}

/** The short reference a person can quote: the first four characters of the id. */
export function referenceOf(id: string): string {
  return id.slice(0, 4);
}
