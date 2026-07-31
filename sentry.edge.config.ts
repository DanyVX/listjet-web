import * as Sentry from "@sentry/nextjs";

// The edge runtime is where middleware.ts runs (route protection). Same
// no-op-without-DSN behaviour as the server config.
Sentry.init({
  dsn: process.env.SENTRY_DSN,
  enabled: Boolean(process.env.SENTRY_DSN),
  tracesSampleRate: 0.1,
  sendDefaultPii: false,
});
