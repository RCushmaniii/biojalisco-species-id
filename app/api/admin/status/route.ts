import { NextResponse } from "next/server";
import { getAuthUserWithRole } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { PIPELINE } from "@/lib/pipeline-config";
import { checkServices } from "@/lib/admin-status";

/**
 * Live checks behind the admin workflow diagram. The probes themselves are in
 * lib/admin-status.ts.
 *
 * Admin only and rate limited, because every call fans out to ten services.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function GET() {
  let userId: string;
  try {
    const user = await getAuthUserWithRole();
    if (!user.isAdmin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    userId = user.userId;
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const limit = await checkRateLimit(
    `admin-status:${userId}`,
    PIPELINE.adminStatus.rateLimitMax,
    PIPELINE.adminStatus.rateLimitWindowMs,
  );
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded", retryAfterMs: limit.resetMs },
      { status: 429 },
    );
  }

  return NextResponse.json(await checkServices(), {
    headers: { "Cache-Control": "no-store" },
  });
}
