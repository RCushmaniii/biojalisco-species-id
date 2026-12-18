/**
 * The Content-Security-Policy, built per request so scripts can be allowed by
 * nonce instead of by 'unsafe-inline'.
 *
 * Why it matters here: until 2026-12-18 the script policy allowed
 * 'unsafe-inline' and 'unsafe-eval'. That is what turned a bug in the image
 * proxy (it would serve an attacker's SVG from this origin) into script
 * execution. With a nonce, markup that reaches the page without going through
 * the server's renderer cannot run script.
 *
 * How it works: middleware.ts makes a fresh nonce for every request, puts this
 * policy on the response, and passes the nonce to the app in the `x-nonce`
 * request header. Next reads the policy from the request and stamps the nonce
 * on its own scripts. app/layout.tsx stamps it on the one inline script the
 * app writes itself (the theme bootstrap).
 *
 * The cost: a nonce is per request, so no page can be prerendered. Every page
 * is rendered on demand. Do not add `export const dynamic = "force-static"`
 * to a page: its HTML would carry no nonce and it would never hydrate.
 *
 * Only script-src is strict. style-src keeps 'unsafe-inline' because Clerk's
 * components inject their styles at runtime.
 *
 * Runs in the Edge runtime (middleware), so: Web APIs only, no Node imports.
 */

/** The request header that carries the nonce from the middleware to the app. */
export const NONCE_HEADER = "x-nonce";

export function createNonce(): string {
  return btoa(crypto.randomUUID());
}

/**
 * Clerk's Frontend API host, read out of the publishable key, which is
 * "pk_test_" or "pk_live_" followed by base64 of "<host>$". Deriving it means
 * the policy follows the key: moving from the development instance to a
 * production one needs no change here.
 *
 * The publishable key is public by design (it ships to every browser).
 */
function clerkHost(): string | null {
  const key = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || "";
  const encoded = key.split("_")[2];
  if (!encoded) return null;
  try {
    const host = atob(encoded).replace(/\$$/, "");
    return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(host) ? host : null;
  } catch {
    return null;
  }
}

const CLERK_HOST = clerkHost();
const IS_DEV = process.env.NODE_ENV !== "production";

/**
 * For responses the app did not render through the normal path, so they carry
 * no nonce: Clerk's answers to signed-out requests for a protected route (a
 * redirect for a page navigation, a 404 for anything else). No script may run
 * in them. The 404's HTML still displays; it just does not hydrate, and no
 * browser shows it as a page anyway.
 */
export const LOCKED_DOWN_CSP = [
  "default-src 'self'",
  "script-src 'none'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join("; ");

export function buildCsp(nonce: string): string {
  const clerk = CLERK_HOST ? [`https://${CLERK_HOST}`] : [];

  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": [
      "'self'",
      `'nonce-${nonce}'`,
      ...clerk,
      // Clerk's bot protection (Cloudflare Turnstile) and fraud checks.
      "https://challenges.cloudflare.com",
      "https://*.protect.clerk.com",
      // React Refresh needs eval in `next dev`. Never in production.
      ...(IS_DEV ? ["'unsafe-eval'"] : []),
    ],
    "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
    "font-src": ["'self'", "https://fonts.gstatic.com"],
    "img-src": [
      "'self'",
      "data:",
      "blob:",
      "https://*.blob.vercel-storage.com",
      "https://img.clerk.com",
    ],
    "connect-src": [
      "'self'",
      ...clerk,
      // The port wildcard is Clerk's requirement: these hosts answer on ports other than 443.
      "https://*.protect.clerk.com:*",
      "https://clerk-telemetry.com",
      // Where the Sentry browser SDK posts error events.
      "https://*.ingest.sentry.io",
      "https://*.ingest.us.sentry.io",
      "https://*.ingest.de.sentry.io",
    ],
    "frame-src": [
      ...clerk,
      "https://challenges.cloudflare.com",
      "https://*.protect.clerk.com",
    ],
    "worker-src": ["'self'", "blob:"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };

  return Object.entries(directives)
    .filter(([, sources]) => sources.length > 0)
    .map(([name, sources]) => `${name} ${sources.join(" ")}`)
    .join("; ");
}
