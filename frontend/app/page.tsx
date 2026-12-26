import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ItamLandingPage } from "@/components/landing/itam-landing-page";
import { getDefaultDashboardRoute } from "@/features/authentication/utils/roles";
import { getServerSession } from "@/services/auth-service/session";
import { LoadingState } from "@/shared/components/feedback/loading-state";

export async function LandingRedirector() {
  const session = await getServerSession();

  if (!session) {
    return <ItamLandingPage />;
  }

  const dashboardRoute = getDefaultDashboardRoute(session.user.roles);
  if (!dashboardRoute) {
    redirect("/unauthorized?reason=no_role");
    return null;
  }

  redirect(dashboardRoute);
  return null;
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-white p-6">
          <LoadingState label="Loading Assetra..." />
        </div>
      }
    >
      <LandingRedirector />
    </Suspense>
  );
}
