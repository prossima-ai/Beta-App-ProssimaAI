/**
 * Report a client-side error with context to the browser console (never throws).
 *
 * There is no browser telemetry sink (the Datadog removal, #386): the console
 * is the only record of it, so the report stays useful to anyone with
 * developer tools open.
 */
export function reportClientError(
  error: unknown,
  context: Record<string, unknown>
) {
  try {
    const message = error instanceof Error ? error.message : String(error);
    console.error(message, context);
  } catch {
    // Fail-safe: logging must never break the caller.
  }
}
