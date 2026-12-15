/**
 * Report a client-side error with context to the browser console (never throws).
 *
 * sparkle has no application logger, so — like the rest of this package —
 * `console` is its sink (GEN8). There is no telemetry service behind it (the
 * Datadog removal, #386): the console is the only record of the error, which
 * keeps the report useful to anyone with developer tools open.
 *
 * The error is passed as-is so its stack is kept.
 */
export function reportClientError(
  error: unknown,
  context: Record<string, unknown>
) {
  try {
    console.error(error, context);
  } catch {
    // Fail-safe: logging must never break the caller.
  }
}
