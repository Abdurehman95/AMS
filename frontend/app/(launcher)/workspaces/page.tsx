import { redirect } from "next/navigation";
import { getDefaultDashboardRoute } from "@/features/authentication/utils/roles";
import { requireAuthenticatedSession } from "@/services/auth-service/session";

export default async function WorkspacesPage() {
  const session = await requireAuthenticatedSession();
  const dashboardRoute = getDefaultDashboardRoute(session.user.roles);

  if (!dashboardRoute) {
    redirect("/unauthorized?reason=no_role");
  }

  redirect(dashboardRoute);
}
