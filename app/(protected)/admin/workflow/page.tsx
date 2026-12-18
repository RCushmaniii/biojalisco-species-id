import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthUserWithRole } from "@/lib/auth";
import { WorkflowDiagram } from "@/components/workflow-diagram";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Workflow",
  robots: { index: false, follow: false },
};

/**
 * Admin only. Three things keep everyone else out, in this order:
 *   1. middleware.ts answers signed-out requests to /admin before this runs
 *   2. this page redirects anyone whose Clerk role is not "admin"
 *   3. /api/admin/status, which feeds the live lights, checks the role again
 *
 * The diagram itself holds no secrets: it describes the pipeline and shows
 * whether each service answers. It is private because it is a map of the
 * system, not because any one fact on it is sensitive.
 */
export default async function AdminWorkflowPage() {
  let isAdmin = false;
  try {
    isAdmin = (await getAuthUserWithRole()).isAdmin;
  } catch {
    redirect("/");
  }

  if (!isAdmin) {
    redirect("/dashboard");
  }

  return <WorkflowDiagram />;
}
