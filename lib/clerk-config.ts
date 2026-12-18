/**
 * Whether Clerk is configured with a real publishable key.
 *
 * The app is meant to run without Clerk (see "Graceful degradation" in
 * AGENTS.md), so anything that renders a Clerk component has to ask first:
 * outside a <ClerkProvider> those components throw, and the page answers 500.
 * The root layout mounts the provider on this same check.
 */
const clerkKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || "";

/** A placeholder copied from `.env.local.example` ends in "..." and is not a key. */
export const hasClerkKey = clerkKey.length > 20 && !clerkKey.endsWith("...");
