// Keep the exported Logger type for compatibility with existing imports.
export type { Logger } from "pino";

// Pino-like levels we expose
type Level = "trace" | "debug" | "info" | "warn" | "error";

const IS_DEV = process.env.NODE_ENV === "development";

// Type guard to check if value is a plain object (not null, not array)
function isPlainObject(value: unknown): value is Record<string, unknown> {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.prototype.toString.call(value) === "[object Object]"
  );
}

// Normalize arguments to match how pino is used in the codebase:
// - pino style: logger.info({ ctx }, "message")
// - also seen:  logger.info("message", { ctx })
// - minimal:    logger.info("message")
function toMessageAndContext(
  arg1?: LogArg,
  arg2?: LogArg
): { message?: LogMessage; context?: LogContext } {
  if (typeof arg1 === "string") {
    // Handle: logger.error("message", error) or logger.error("message", context)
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
 * Browser-side logger with the same call shape as the server's pino logger,
 * so code shared between the server, the SPA and the browser extension logs
 * the same way everywhere (the extension bundles resolve `@app/logger/logger`
 * to this file).
 *
 * It writes to the browser console in development and does nothing in
 * production: there is no browser telemetry sink, and no third-party script is
 * loaded to provide one (the Datadog removal, #386). Production builds
 * therefore behave exactly as they did before that removal, when the logs
 * went to a service that was never initialized.
 */
function makeLogger(baseBindings?: LogContext) {
  const call = (level: Level, arg1?: LogArg, arg2?: LogArg) => {
    if (!IS_DEV) {
      return;
    }
    const { message, context } = toMessageAndContext(arg1, arg2);

    // Merge child bindings with per-call context
    const mergedContext = {
      // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
      ...(baseBindings || {}),
      // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
      ...(context || {}),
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

    // Pino-like child logger to bind persistent context
    child: (bindings?: LogContext) =>
      // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
      makeLogger({ ...(baseBindings || {}), ...(bindings || {}) }),
  };
}

const clientLogger = makeLogger();
export default clientLogger;
