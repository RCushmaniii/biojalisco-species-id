import * as Sentry from "@sentry/nextjs";

// Runs for middleware.ts, the only code in this app on the Edge runtime.
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

Sentry.init({
  dsn,
  enabled: Boolean(dsn),
  environment: process.env.VERCEL_ENV || process.env.NODE_ENV,
  tracesSampleRate: 0.1,
  dataCollection: {
    userInfo: false,
    httpBodies: [],
  },
});
