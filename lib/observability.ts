import * as Sentry from "@sentry/nextjs";

/**
 * One place to report a server-side failure.
 *
 * Wraps Sentry rather than calling it directly from every route so that:
 *   - the console.error stays. Sentry is the alerting channel, but Vercel's
 *     log stream is what you actually read while debugging a live incident,
 *     and losing it would be a downgrade.
 *   - routes don't each decide what context to attach.
 *   - it degrades to plain logging when SENTRY_DSN is unset (local, CI),
 *     with no conditional import dance at every call site.
 */
export function reportError(
  message: string,
  error: unknown,
  context?: Record<string, unknown>
): void {
  console.error(message, error, context ?? "");

  if (!process.env.SENTRY_DSN) return;

  Sentry.withScope((scope) => {
    if (context) {
      for (const [k, v] of Object.entries(context)) scope.setExtra(k, v);
    }
    scope.setTransactionName(message);
    // A non-Error (a Supabase error object, say) still needs to reach
    // Sentry — captureException on a plain object produces a useless
    // "Non-Error exception", so wrap it with the message we already have.
    if (error instanceof Error) {
      Sentry.captureException(error);
    } else {
      Sentry.captureException(new Error(`${message}: ${JSON.stringify(error)?.slice(0, 500)}`));
    }
  });
}
