import * as Sentry from "@sentry/nextjs";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

Sentry.init({
  dsn,
  enabled: Boolean(dsn),
  environment: process.env.NEXT_PUBLIC_VERCEL_ENV || process.env.NODE_ENV,
  tracesSampleRate: 0.1,

  // No Session Replay and no feedback widget, on purpose. Replay would record
  // researchers' screens, including photos and locations of protected species,
  // and it is the scarcest quota. Add it only with a privacy-page change.
  dataCollection: {
    userInfo: false,
    httpBodies: [],
  },

  // Noise filtering. Two mechanisms, both deliberately narrow, because
  // over-filtering hides real errors. Add an ignoreErrors entry only for noise
  // that has actually appeared in this project, and name its cause.
  ignoreErrors: [
    // Chrome and Safari raise these when a ResizeObserver callback outlasts a
    // frame. Browser-generated, benign, and they carry no stack trace.
    "ResizeObserver loop limit exceeded",
    "ResizeObserver loop completed with undelivered notifications",
  ],

  beforeSend(event) {
    // In-app browsers and extensions inject scripts into every page. When
    // those throw, the error lands in this page's context and arrives stamped
    // with this site's URL. An error caught by the global handlers whose stack
    // has no frame from this origin was not thrown by anything this app ships.
    const first = event.exception?.values?.[0];
    const mechanism = first?.mechanism?.type ?? "";
    const fromGlobalHandler =
      mechanism.includes("onunhandledrejection") || mechanism.includes("onerror");
    const frames =
      event.exception?.values?.flatMap((v) => v.stacktrace?.frames ?? []) ?? [];
    if (fromGlobalHandler && frames.length > 0) {
      const origin = window.location.origin;
      const hasOwnFrame = frames.some(
        (f) => f.filename?.startsWith(origin),
      );
      if (!hasOwnFrame) return null;
    }
    return event;
  },
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
