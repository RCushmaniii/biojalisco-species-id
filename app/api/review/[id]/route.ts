import { NextRequest, NextResponse } from "next/server";
import { requireReviewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { observations } from "@/lib/db/schema";
import { and, eq } from "drizzle-orm";
import { isUuid } from "@/lib/validation";

const ACTIONS = ["approve", "reject", "unpublish"] as const;
type Action = (typeof ACTIONS)[number];

const MAX_NAME = 200;
const MAX_NOTES = 1000;

/**
 * Review actions, reviewers and admins only.
 *
 *   approve    pending  -> approved  (published in the public gallery)
 *   reject     pending  -> rejected  (notes required; the member sees them)
 *   unpublish  approved -> pending   (taken down, back in the review queue)
 *
 * `unpublish` exists because approving is one decision by one person and it
 * publishes a photo and a location to everyone. Until 2026-12-18 there was no
 * way back short of the member deleting their own observation.
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const reviewerId = await requireReviewer();
    const { id } = await params;
    if (!isUuid(id)) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    let body: Record<string, unknown>;
    try {
      const parsed: unknown = await request.json();
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("not an object");
      }
      body = parsed as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { error: "Request body must be a JSON object" },
        { status: 400 },
      );
    }

    const action = body.action as Action;
    if (!ACTIONS.includes(action)) {
      return NextResponse.json(
        { error: 'action must be "approve", "reject" or "unpublish"' },
        { status: 400 },
      );
    }

    const notes =
      typeof body.notes === "string"
        ? body.notes.trim().slice(0, MAX_NOTES)
        : "";

    if (action === "reject" && !notes) {
      return NextResponse.json(
        { error: "Rejection requires reviewer notes" },
        { status: 400 },
      );
    }

    const rows = await db
      .select()
      .from(observations)
      .where(eq(observations.id, id))
      .limit(1);

    if (rows.length === 0) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const current = rows[0];
    const expected = action === "unpublish" ? "approved" : "pending";

    if (current.status !== expected) {
      return NextResponse.json(
        { error: `Observation is ${current.status}, not ${expected}` },
        { status: 409 },
      );
    }

    const updates: Record<string, unknown> = {
      status:
        action === "approve"
          ? "approved"
          : action === "reject"
            ? "rejected"
            : "pending",
      // Taking an observation down keeps the earlier note unless a new one
      // is given.
      reviewerNotes:
        action === "unpublish" ? notes || current.reviewerNotes : notes || null,
      reviewedBy: reviewerId,
      reviewedAt: new Date(),
    };

    // If corrections are provided, snapshot the original AI data first.
    if (
      action === "approve" &&
      body.corrections &&
      typeof body.corrections === "object" &&
      !Array.isArray(body.corrections)
    ) {
      const corrections = body.corrections as Record<string, unknown>;

      if (!current.originalAiIdentification) {
        updates.originalAiIdentification = {
          commonName: current.commonName,
          nombreComun: current.nombreComun,
          scientificName: current.scientificName,
          breed: current.breed,
          taxonomy: current.taxonomy,
          conservation: current.conservation,
        };
      }

      const strOrNull = (v: unknown) =>
        typeof v === "string" ? v.trim().slice(0, MAX_NAME) || null : null;
      if (corrections.commonName !== undefined)
        updates.commonName = strOrNull(corrections.commonName);
      if (corrections.nombreComun !== undefined)
        updates.nombreComun = strOrNull(corrections.nombreComun);
      if (corrections.scientificName !== undefined)
        updates.scientificName = strOrNull(corrections.scientificName);
      if (corrections.breed !== undefined)
        updates.breed = strOrNull(corrections.breed);
    }

    // The status is part of the condition, so two reviewers acting on the
    // same observation at the same moment cannot both succeed.
    const updated = await db
      .update(observations)
      .set(updates)
      .where(and(eq(observations.id, id), eq(observations.status, expected)))
      .returning({ id: observations.id, status: observations.status });

    if (updated.length === 0) {
      return NextResponse.json(
        { error: "Observation was changed by someone else" },
        { status: 409 },
      );
    }

    return NextResponse.json(updated[0]);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const status =
      message === "Forbidden" ? 403 : message === "Unauthorized" ? 401 : 500;
    const clientMessage =
      status === 403
        ? "Forbidden"
        : status === 401
          ? "Unauthorized"
          : "Review action failed";
    console.error("Review error:", message || error);
    return NextResponse.json({ error: clientMessage }, { status });
  }
}
