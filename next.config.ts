import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

/**
 * The one public address of this app. Sitemap, canonical tags, JSON-LD,
 * robots.txt and the web manifest all use it.
 */
const CANONICAL_HOST = "biojalisco.cushlabs.ai";

/**
 * The Vercel-assigned production alias. It serves the same deployment, so
 * until 2026-12-18 the site was reachable, crawlable and sign-in-able at two
 * addresses with separate cookies. It now redirects to CANONICAL_HOST.
 *
 * Per-deployment URLs (biojalisco-species-<hash>-...vercel.app) are NOT
 * matched, so a specific build can still be opened directly for inspection
 * or after a rollback.
 */
const LEGACY_HOST = "biojalisco-species-id.vercel.app";

const securityHeaders = [
  { key: "X-DNS-Prefetch-Control", value: "on" },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value:
      "camera=(self), microphone=(), geolocation=(self), interest-cohort=()",
  },
  // Content-Security-Policy is NOT set here. It needs a fresh nonce on every
  // request, so middleware.ts sets it (policy in lib/csp.ts). Adding one here
  // as well would enforce two policies at once and block every inline script.
];

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.public.blob.vercel-storage.com",
      },
      {
        protocol: "https",
        hostname: "*.private.blob.vercel-storage.com",
      },
    ],
  },
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: LEGACY_HOST }],
        destination: `https://${CANONICAL_HOST}/:path*`,
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
};

export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG || "cushlabsai",
  project: process.env.SENTRY_PROJECT || "biojalisco-species-id",

  // Source maps upload only when the build has this credential. Without it the
  // build still succeeds and errors are still reported, with minified stacks.
  authToken: process.env.SENTRY_AUTH_TOKEN,
  widenClientFileUpload: true,

  // Only print upload logs in CI
  silent: !process.env.CI,
});
