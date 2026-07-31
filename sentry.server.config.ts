import * as Sentry from "@sentry/nextjs";

// No-ops entirely when SENTRY_DSN is unset, so local dev and CI stay quiet
// and nothing has to be stubbed out. Sampling is low because the interesting
// signal here is errors, not traces — a solo operator wants a short list of
// real failures, not a performance dashboard to maintain.
Sentry.init({
  dsn: process.env.SENTRY_DSN,
  enabled: Boolean(process.env.SENTRY_DSN),
  tracesSampleRate: 0.1,
  // Payloads can include listing titles and supplier names. Not secrets, but
  // no reason to ship customer data to a third party by default.
  sendDefaultPii: false,
});
