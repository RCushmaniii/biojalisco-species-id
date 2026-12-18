import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import {
  NextResponse,
  type NextFetchEvent,
  type NextRequest,
} from "next/server";
import {
  LOCKED_DOWN_CSP,
  NONCE_HEADER,
  buildCsp,
  createNonce,
} from "@/lib/csp";

// NOTE: /api/image is intentionally NOT protected. The public observations
// gallery (anonymous visitors) renders images through it. Clerk's
// auth.protect() returns 404 for unauthenticated API requests, so listing it
// here silently breaks all gallery images for signed-out users. The route is
// safe to expose: it has its own SSRF allowlist + per-IP rate limiting and
// only serves unguessable blob URLs for approved observations.
const isProtectedRoute = createRouteMatcher([
  "/dashboard",
  "/identify",
  "/review",
  "/admin(.*)",
  "/api/identify",
  "/api/observations(.*)",
  "/api/review(.*)",
  "/api/admin(.*)",
  "/api/geocode",
]);

// Kept as middleware.ts on purpose. Next 16 deprecates this name in favour of
// proxy.ts, but under proxy.ts (Node runtime) Clerk 7 auth.protect() classifies
// every request as a page navigation, so signed-out fetch() calls to the
// protected API routes get a 307 to /sign-in (an HTML page) instead of a 404.
// Verified locally on 2026-10-09 with Next 16.3.8 + @clerk/nextjs 7.9.11.
// Re-test before renaming.
//
// Re-tested 2026-12-18 on Next 16.5.3 + @clerk/nextjs 7.15.2, both ways:
//   middleware.ts  signed-out POST /api/identify      -> 404
//   proxy.ts       signed-out POST /api/identify      -> 307 /sign-in?redirect_url=...
//   proxy.ts       signed-out GET  /api/review?count  -> 307, even with
//                  Sec-Fetch-Dest: empty and Accept: application/json
// So the rename is still blocked. The way out, if Next removes middleware.ts,
// is to stop relying on auth.protect() to classify the request: check
// auth().userId here and return a JSON 401 for /api/* paths explicitly.
const hasClerkKey = !!process.env.CLERK_SECRET_KEY;

/**
 * Continues the request with a fresh nonce and the Content-Security-Policy
 * built around it. The policy goes on the response for the browser, and on
 * the request so the renderer can find the nonce: Next stamps it on its own
 * scripts, and app/layout.tsx reads `x-nonce` for the one inline script the
 * app writes. See lib/csp.ts for why.
 *
 * This is the only place the policy is set. next.config.ts sets the other
 * security headers but must not set a second Content-Security-Policy: two
 * policies are both enforced, and one without the nonce would block every
 * inline script Next emits.
 */
function continueWithCsp(request: NextRequest): NextResponse {
  const nonce = createNonce();
  const policy = buildCsp(nonce);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(NONCE_HEADER, nonce);
  requestHeaders.set("Content-Security-Policy", policy);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

/**
 * The answer to a signed-out request for a protected API route, or a
 * signed-out write to any protected route: a plain 404, made here.
 *
 * Why not leave it to auth.protect(): protect() does not answer 404 itself.
 * It rewrites the request to a path that does not exist and lets the
 * not-found page supply the status. Since the nonce policy (lib/csp.ts) the
 * not-found page is rendered on demand, and on Vercel a non-GET request that
 * lands on it answers 200. Measured in production 2026-12-18, right after the
 * policy shipped: signed-out POST /api/identify, DELETE /api/observations/<id>
 * and PATCH /api/review/<id> all answered 200 with the not-found HTML. No
 * handler ran, but a client saw "success". `next start` answers 404 for the
 * same requests, so this cannot be reproduced or tested locally: after
 * touching this file, check those three requests against production.
 *
 * 404 rather than 401, to keep what protect() intended: a signed-out caller
 * is not told which routes exist.
 */
function signedOutNotFound(): NextResponse {
  return NextResponse.json(
    { error: "Not found" },
    {
      status: 404,
      headers: {
        "Cache-Control": "no-store",
        "Content-Security-Policy": LOCKED_DOWN_CSP,
      },
    },
  );
}

const isRead = (method: string) => method === "GET" || method === "HEAD";

const withClerk = clerkMiddleware(async (auth, request) => {
  if (isProtectedRoute(request)) {
    const isApi = request.nextUrl.pathname.startsWith("/api/");
    if ((isApi || !isRead(request.method)) && !(await auth()).userId) {
      return signedOutNotFound();
    }
    // Pages: protect() redirects a signed-out navigation to the sign-in page
    // and sends any other signed-out read to the not-found page (404).
    await auth.protect();
  }
  return continueWithCsp(request);
});

/**
 * auth.protect() answers a signed-out request itself and never reaches
 * continueWithCsp, so that answer would go out with no policy at all. It gets
 * the locked-down one instead. Adding a header is all this wrapper does.
 */
async function protectedWithCsp(request: NextRequest, event: NextFetchEvent) {
  const response = await withClerk(request, event);
  if (response && !response.headers.has("Content-Security-Policy")) {
    try {
      response.headers.set("Content-Security-Policy", LOCKED_DOWN_CSP);
    } catch {
      // Some Response objects have immutable headers. Leave those as they are.
    }
  }
  return response;
}

export default hasClerkKey
  ? protectedWithCsp
  : (request: NextRequest) => continueWithCsp(request);

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
