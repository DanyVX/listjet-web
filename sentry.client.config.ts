import * as Sentry from "@sentry/nextjs";

// Browser-side. Uses the PUBLIC DSN — this value ships to the client by
// design; a Sentry ingest DSN is write-only and safe to expose.
Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  enabled: Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN),
  tracesSampleRate: 0.1,
  replaysSessionSampleRate: 0,
  replaysOnErrorSampleRate: 0,
  sendDefaultPii: false,
});
