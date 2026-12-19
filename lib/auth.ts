/**
 * Roles live in Clerk `publicMetadata.role`:
 *
 *   (none)      a signed-in member: can identify and manage their own observations
 *   'reviewer'  can also work the review queue at /review
 *   'admin'     everything a reviewer can do, plus the admin area at /admin
 *
 * An admin is always a reviewer. There is no way to be an admin who cannot see
 * the review queue, on purpose: whoever runs the system needs to see what it
 * is producing.
 */
export type Role = "admin" | "reviewer" | null;

export interface AuthUser {
  userId: string;
  role: Role;
  isReviewer: boolean;
  isAdmin: boolean;
}

function toRole(value: unknown): Role {
  return value === "admin" || value === "reviewer" ? value : null;
}

export async function getAuthUserId(): Promise<string> {
  try {
    const { auth } = await import("@clerk/nextjs/server");
    const { userId } = await auth();
    if (!userId) {
      throw new Error("Unauthorized");
    }
    return userId;
  } catch (e) {
    if (e instanceof Error && e.message === "Unauthorized") throw e;
    // Clerk not configured — use demo mode placeholder
    throw new Error("Unauthorized");
  }
}

export async function getAuthUserWithRole(): Promise<AuthUser> {
  try {
    const { auth, currentUser } = await import("@clerk/nextjs/server");
    const { userId } = await auth();
    if (!userId) throw new Error("Unauthorized");
    const user = await currentUser();
    const role = toRole(
      (user?.publicMetadata as Record<string, unknown>)?.role,
    );
    return {
      userId,
      role,
      isReviewer: role === "reviewer" || role === "admin",
      isAdmin: role === "admin",
    };
  } catch (e) {
    if (e instanceof Error && e.message === "Unauthorized") throw e;
    throw new Error("Unauthorized");
  }
}

/**
 * Who is looking at a public page, or null for a visitor who is not signed
 * in. Never throws: a public page must render for everyone, and treats "could
 * not tell" as "not signed in".
 */
export async function getOptionalViewer(): Promise<AuthUser | null> {
  try {
    return await getAuthUserWithRole();
  } catch {
    return null;
  }
}

export async function requireReviewer(): Promise<string> {
  const { userId, isReviewer } = await getAuthUserWithRole();
  if (!isReviewer) throw new Error("Forbidden");
  return userId;
}

export async function requireAdmin(): Promise<string> {
  const { userId, isAdmin } = await getAuthUserWithRole();
  if (!isAdmin) throw new Error("Forbidden");
  return userId;
}
