import * as Sentry from "@sentry/nextjs";

// The DSN comes from the environment, never from this file. With no DSN the
// SDK stays disabled, so local development, CI and forks report nothing.
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

Sentry.init({
  dsn,
  enabled: Boolean(dsn),
  environment: process.env.VERCEL_ENV || process.env.NODE_ENV,

  // Low traffic, so 10% of requests is enough to see slow pipeline stages
  // without spending the span quota.
  tracesSampleRate: 0.1,

  // Errors are for debugging the pipeline, not for profiling people. Do not
  // attach IP addresses, user identifiers or request bodies (the body of
  // /api/identify is a photo). The privacy page states this; keep them in step.
  dataCollection: {
    userInfo: false,
    httpBodies: [],
  },
});
