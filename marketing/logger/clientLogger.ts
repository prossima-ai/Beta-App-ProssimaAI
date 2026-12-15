// Keep the exported Logger type for compatibility with existing imports.
export type { Logger } from "pino";

type Level = "trace" | "debug" | "info" | "warn" | "error";

const IS_DEV = process.env.NODE_ENV === "development";

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.prototype.toString.call(value) === "[object Object]"
  );
}

function toMessageAndContext(
  arg1?: LogArg,
  arg2?: LogArg
): { message?: LogMessage; context?: LogContext } {
  if (typeof arg1 === "string") {
    const message = arg1;
    const context = isPlainObject(arg2) ? arg2 : undefined;
    return { message, context };
  }
  const context = isPlainObject(arg1) ? arg1 : undefined;
  const message = typeof arg2 === "string" ? arg2 : undefined;
  return { message, context };
}

type LogContext = Record<string, unknown>;
type LogMessage = string;
type LogArg = LogContext | LogMessage;

/**
 * Browser-side logger with the same call shape as the server's pino logger.
 * It writes to the browser console in development and does nothing in
 * production: there is no browser telemetry sink, and no third-party script
 * is loaded to provide one (the Datadog removal, #386).
 */
function makeLogger(baseBindings?: LogContext) {
  const call = (level: Level, arg1?: LogArg, arg2?: LogArg) => {
    if (!IS_DEV) {
      return;
    }
    const { message, context } = toMessageAndContext(arg1, arg2);

    const mergedContext = {
      ...(baseBindings ?? {}),
      ...(context ?? {}),
    };

    try {
      const consoleLevel =
        level === "trace" || level === "debug" ? "debug" : level;
      const hasCtx = Object.keys(mergedContext).length > 0;
      if (hasCtx && message !== undefined) {
        console[consoleLevel](message, mergedContext);
      } else if (hasCtx) {
        console[consoleLevel](mergedContext);
      } else if (message !== undefined) {
        console[consoleLevel](message);
      }
    } catch {
      // Fail-safe: logging must never break the caller.
    }
  };

  return {
    trace: (a?: LogArg, b?: LogArg) => call("trace", a, b),
    debug: (a?: LogArg, b?: LogArg) => call("debug", a, b),
    info: (a?: LogArg, b?: LogArg) => call("info", a, b),
    warn: (a?: LogArg, b?: LogArg) => call("warn", a, b),
    error: (a?: LogArg, b?: LogArg) => call("error", a, b),

    child: (bindings?: LogContext) =>
      makeLogger({ ...(baseBindings ?? {}), ...(bindings ?? {}) }),
  };
}

const clientLogger = makeLogger();
export default clientLogger;
