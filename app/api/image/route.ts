import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { PIPELINE } from "@/lib/pipeline-config";

export const dynamic = "force-dynamic";

// Generous per-IP limit: the public gallery legitimately loads up to ~100
// images in a single page view, so the cap bounds abusive floods without
// breaking normal browsing. Bandwidth-only endpoint (no paid API behind it).
const RATE_LIMIT_MAX = PIPELINE.imageProxy.rateLimitMax;
const RATE_LIMIT_WINDOW = PIPELINE.imageProxy.rateLimitWindowMs;

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip") || "unknown";
}

// Only PRIVATE Vercel Blob hosts are proxied. lib/blob.ts getImageUrl() routes
// nothing else through here, and a private blob is readable only with the
// credential of the store that owns it, so in practice this means "this app's
// own store".
//
// Until 2026-12-18 the check was endsWith(".blob.vercel-storage.com"), which
// also matched every PUBLIC store on Vercel. Public blobs ignore the
// Authorization header, so anyone could upload a file to their own store and
// have this route serve it from this app's origin. With an SVG that is script
// execution on our origin (stored XSS), because the old content-type check
// accepted anything starting with "image/". Do not widen this suffix.
const ALLOWED_HOST_SUFFIX = ".private.blob.vercel-storage.com";

// Raster formats only. uploadImage() in lib/blob.ts re-encodes every upload to
// JPEG, so this list is already wider than what the store contains. SVG is
// excluded on purpose: it is a document format that can carry script.
const ALLOWED_CONTENT_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
]);

function isAllowedBlobUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return (
      parsed.protocol === "https:" &&
      parsed.username === "" &&
      parsed.password === "" &&
      parsed.port === "" &&
      parsed.hostname.endsWith(ALLOWED_HOST_SUFFIX)
    );
  } catch {
    return false;
  }
}

export async function GET(request: NextRequest) {
  // Public proxy: the community observations gallery is public and only lists
  // approved observations. Blob URLs are unguessable, and isAllowedBlobUrl below
  // restricts fetches to private Vercel Blob hosts (SSRF protection). No auth gate here —
  // an auth requirement breaks images for unauthenticated visitors (see commit 16c9b5f).
  const rateCheck = await checkRateLimit(
    `image:${getClientIp(request)}`,
    RATE_LIMIT_MAX,
    RATE_LIMIT_WINDOW,
  );
  if (!rateCheck.allowed) {
    return new NextResponse("Too many requests", {
      status: 429,
      headers: { "Retry-After": String(Math.ceil(rateCheck.resetMs / 1000)) },
    });
  }

  const url = request.nextUrl.searchParams.get("url");
  if (!url) {
    return new NextResponse("Missing url param", { status: 400 });
  }

  if (!isAllowedBlobUrl(url)) {
    return new NextResponse("Invalid URL", { status: 400 });
  }

  try {
    const token = process.env.BLOB_READ_WRITE_TOKEN;
    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      // A redirect would leave the allowlisted host after the check above.
      redirect: "error",
    });

    if (!response.ok) {
      return new NextResponse("Image not found", { status: 404 });
    }

    // Validate the response is a raster image. Parameters are dropped, so the
    // header we send back is one of the fixed strings in the allowlist.
    const contentType = (response.headers.get("content-type") || "")
      .split(";")[0]
      .trim()
      .toLowerCase();
    if (!ALLOWED_CONTENT_TYPES.has(contentType)) {
      return new NextResponse("Not an image", { status: 400 });
    }

    const body = await response.arrayBuffer();
    return new NextResponse(body, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=86400, immutable",
        // Defence in depth: if this URL is ever opened as a page, the browser
        // must treat the body as inert bytes and never sniff another type.
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    console.error(
      "Image proxy error:",
      err instanceof Error ? err.message : err,
    );
    return new NextResponse("Failed to fetch image", { status: 500 });
  }
}
