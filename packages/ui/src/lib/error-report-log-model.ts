/**
 * @interlace/ui: the small half of error reporting, as pure functions: what a report holds, how a
 * flood of the same failure becomes one row with a count, how rows are kept and trimmed, and the
 * browser's two handlers. This is all the first page load needs (`reportError` and
 * `installGlobalHandlers`), so it holds nothing else: no listeners, no restore-from-storage rules,
 * no text formatting, no fallback copy. Those live in `error-report-model`, which a page imports
 * only where it uses them. No DOM, no React, no storage library, no network: the clock, the id maker
 * and the event target are all passed in.
 *
 * ## What a report holds, and what it never holds
 *
 * | Holds                                                      | Never holds                        |
 * | ---------------------------------------------------------- | ---------------------------------- |
 * | `where`: a place the developer named ('checkout: save')   | props, state, storage contents     |
 * | `message` and `stack`, redacted, then trimmed to a limit   | the URL's query string or hash     |
 * | a time, a count, a random id, whether it was fatal         | a name, an email, a device id      |
 *
 * Nothing here sends anything. The default reporter writes one development line to the console
 * and does nothing in production; a crash service is one `setReporter` call.
 */

/** One caught failure, as the log keeps it and a reporter receives it. */
export interface ErrorReport {
  /** A stable id for this report, from `makeId`; never derived from the message. */
  id: string;
  /** Epoch ms from the injected clock. */
  at: number;
  /** What the person was doing, chosen by the caller: 'checkout: save', 'uncaught', 'route: /play'. */
  where: string;
  /** Redacted, then trimmed to `maxMessage` characters. */
  message: string;
  /** Redacted, then trimmed to `maxStackLines` lines. Absent when the thrown value had no stack. */
  stack?: string;
  fatal: boolean;
  /** 1 for a single report; more when the same `where` and `message` repeated within `coalesceMs`. */
  count: number;
}

export type Reporter = (report: ErrorReport) => void;

export interface ErrorLogOptions {
  /** How many reports the log keeps. @default 25 */
  max?: number;
  /** Characters kept of a message. @default 300 */
  maxMessage?: number;
  /** Lines kept of a stack. @default 12 */
  maxStackLines?: number;
  /** Repeats of one `where` and `message` inside this window are one report with a count. @default 1000 */
  coalesceMs?: number;
  now?: () => number;
  makeId?: () => string;
  /** Applied to message and stack before anything is kept or reported. The app's redaction hook. */
  redact?: (text: string) => string;
}

/**
 * The part of a log the first load needs: build a report, keep it, tell the reporter. It also
 * carries what the rest is built from (`extendErrorLog` in `error-report-model` adds `restore`,
 * `subscribe` and `clear`), so those are not in the first load's bytes.
 */
export interface ErrorLogCore {
  /** Builds a report, keeps it, tells the reporter. Never throws. Returns the kept report, or
   * `undefined` when it was dropped (a reporter that reported from inside itself). */
  report(error: unknown, where: string, fatal?: boolean): ErrorReport | undefined;
  /** Oldest first. The same array until something changes, so it can feed `useSyncExternalStore`. */
  recent(): readonly ErrorReport[];
  /** `null` restores the development logger. */
  setReporter(next: Reporter | null): void;
  /** Swap the kept rows for `next`, then call `onChange`. The one way `restore` and `clear` write. */
  replace(next: readonly ErrorReport[]): void;
  /** Called after every report and every `replace`. Set by whatever wants to hear a change. */
  onChange: (() => void) | undefined;
  /** What the log was made with, for the features built on it. */
  readonly settings: CoreSettings;
}

/** Everything the small log needs, with no defaults of its own: the caller says all of it. */
export interface CoreSettings {
  /** How many reports are kept. */
  max: number;
  /** Repeats of one `where` and `message` inside this window are one report with a count. */
  coalesceMs: number;
  now: () => number;
  makeId: () => string;
  /** Turns what was thrown into a report: `buildReport` with limits, or `toReport` with redaction. */
  build: (error: unknown, where: string, fatal: boolean, meta: { id: string; at: number }) => ErrorReport;
}

export interface ErrorLog {
  /** Builds a report, keeps it, tells the reporter. Never throws. Returns the kept report, or
   * `undefined` when it was dropped (a reporter that reported from inside itself). */
  report(error: unknown, where: string, fatal?: boolean): ErrorReport | undefined;
  /** Oldest first. The same array until something changes, so it can feed `useSyncExternalStore`. */
  recent(): readonly ErrorReport[];
  /** Validated; rows already in the log (by id) are skipped; kept ones go in front. */
  restore(earlier: readonly unknown[]): void;
  /** `null` restores the development logger. */
  setReporter(next: Reporter | null): void;
  subscribe(listener: () => void): () => void;
  clear(): void;
}

export const DEFAULT_MAX = 25;
export const DEFAULT_MAX_MESSAGE = 300;
export const DEFAULT_MAX_STACK_LINES = 12;
export const DEFAULT_COALESCE_MS = 1000;
export const UNPRINTABLE = '[unprintable error]';
export const ELLIPSIS = '…';

declare const __DEV__: boolean | undefined;
// Bundlers replace `process.env.NODE_ENV` at build time; this only types it, with no @types/node.
declare const process: { env: { NODE_ENV?: string } } | undefined;

/** React Native sets `__DEV__`; on the web a bundler sets `process.env.NODE_ENV`. */
export function isDevelopment(): boolean {
  if (typeof __DEV__ !== 'undefined') return Boolean(__DEV__);
  return typeof process !== 'undefined' && process.env.NODE_ENV !== 'production';
}

/** The only default reporter: one console line in development, nothing in production. */
export const developmentReporter: Reporter = (report) => {
  if (isDevelopment()) console.warn(`[${report.where}] ${report.message}`);
};

let idCounter = 0;
/** A short random id. Never derived from the message. */
export function defaultMakeId(): string {
  idCounter += 1;
  return Math.floor(Math.random() * 36 ** 6)
    .toString(36)
    .padStart(6, '0')
    .concat(idCounter.toString(36));
}

/** Keep at most `max` characters, the last one an ellipsis when something was cut. */
export function trimMessage(text: string, max: number): string {
  if (text.length <= max) return text;
  return text.slice(0, Math.max(0, max - ELLIPSIS.length)) + ELLIPSIS;
}

/** Keep the first `maxLines` lines. */
export function trimStack(text: string, maxLines: number): string {
  return text.split('\n').slice(0, maxLines).join('\n');
}

function printable(value: unknown): string {
  try {
    return String(value);
  } catch {
    return UNPRINTABLE;
  }
}

/** What `buildReport` cuts to, and the one thing it may call first. */
export interface Limits {
  maxMessage: number;
  maxStackLines: number;
  /** Must not throw: `toReport` in `error-report-model` is the one that guards the app's own. */
  redact?: (text: string) => string;
}

/** What was thrown, as a message and an optional stack. Anything at all can be thrown. */
export function buildReport(
  error: unknown,
  where: string,
  fatal: boolean,
  meta: { id: string; at: number },
  limits: Limits,
): ErrorReport {
  const redact = limits.redact ?? ((text: string) => text);
  const isError = error instanceof Error;
  // Redact the whole text first, then cut: a secret split by the cut would escape the pattern.
  const message = trimMessage(redact(printable(isError ? error.message : error)), limits.maxMessage);
  const report: ErrorReport = { id: meta.id, at: meta.at, where, message, fatal, count: 1 };
  if (isError && typeof error.stack === 'string' && error.stack !== '') {
    report.stack = trimStack(redact(error.stack), limits.maxStackLines);
  }
  return report;
}

/** The limits the module's own log is built with. */
export const DEFAULT_LIMITS: Limits = {
  maxMessage: DEFAULT_MAX_MESSAGE,
  maxStackLines: DEFAULT_MAX_STACK_LINES,
};

/** The small log: what the first load needs, and the seams the other features are built on. */
export function createCoreLog(settings: CoreSettings): ErrorLogCore {
  const { max, coalesceMs, now, makeId, build } = settings;
  let reports: readonly ErrorReport[] = [];
  let reporter: Reporter = developmentReporter;
  let reporting = false;

  const core: ErrorLogCore = {
    onChange: undefined,
    settings,
    report(error, where, fatal = false) {
      // A reporter that reports from inside itself is dropped: a reporter bug cannot loop.
      if (reporting) return undefined;
      try {
        const at = now();
        const built = build(error, where, fatal, { id: makeId(), at });
        const newest = reports[reports.length - 1];
        let kept: ErrorReport;
        if (
          newest !== undefined &&
          newest.where === built.where &&
          newest.message === built.message &&
          at - newest.at <= coalesceMs
        ) {
          kept = { ...newest, at, count: newest.count + 1, fatal: newest.fatal || built.fatal };
          reports = [...reports.slice(0, -1), kept];
        } else {
          kept = built;
          reports = [...reports, built].slice(-max);
        }
        reporting = true;
        try {
          reporter(kept);
        } catch {
          // Reporting must never become the next crash.
        } finally {
          reporting = false;
        }
        core.onChange?.();
        return kept;
      } catch {
        // A clock or an id maker that throws: the report is lost, the app is not.
      }
      return undefined;
    },
    recent: () => reports,
    setReporter(next) {
      reporter = next ?? developmentReporter;
    },
    replace(next) {
      reports = next;
      core.onChange?.();
    },
  };
  return core;
}

/** The slice of an event target the browser handlers need (a `Window`, or a test's fake). */
export type GlobalEventTarget = Pick<Window, 'addEventListener' | 'removeEventListener'>;

interface ErrorEventLike {
  error?: unknown;
  message?: unknown;
}
interface RejectionEventLike {
  reason?: unknown;
}

const installed = new WeakMap<object, () => void>();

/**
 * Report `error` and `unhandledrejection` on `target`. Idempotent per target; returns the remover.
 * It never calls `preventDefault`, so the browser console still logs.
 */
export function attachGlobalHandlers(
  target: GlobalEventTarget,
  log: Pick<ErrorLogCore, 'report'>,
): () => void {
  const existing = installed.get(target);
  if (existing) return existing;
  const onError = (event: ErrorEventLike) => {
    log.report(event.error ?? event.message, 'uncaught', false);
  };
  const onRejection = (event: RejectionEventLike) => {
    log.report(event.reason, 'unhandled rejection', false);
  };
  target.addEventListener('error', onError as EventListener);
  target.addEventListener('unhandledrejection', onRejection as EventListener);
  const remove = () => {
    target.removeEventListener('error', onError as EventListener);
    target.removeEventListener('unhandledrejection', onRejection as EventListener);
    installed.delete(target);
  };
  installed.set(target, remove);
  return remove;
}
