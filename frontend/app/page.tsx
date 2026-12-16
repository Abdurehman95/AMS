import { Suspense } from "react";
import { redirect } from "next/navigation";
import { sanitizeRedirectPath } from "@/features/authentication/utils/redirect";
import { getDefaultDashboardRoute } from "@/features/authentication/utils/roles";
import { getServerSession } from "@/services/auth-service/session";
import { LoadingState } from "@/shared/components/feedback/loading-state";

interface HomePageProps {
  searchParams?: Promise<{
    callbackUrl?: string;
  }>;
}

export async function LandingRedirector({ searchParams }: HomePageProps) {
  const session = await getServerSession();
  const params = searchParams ? await searchParams : undefined;

  if (!session) {
    const safeCallback = sanitizeRedirectPath(params?.callbackUrl, "");
    const target = safeCallback
      ? `/login?callbackUrl=${encodeURIComponent(safeCallback)}`
      : "/login";
    redirect(target);
    return null;
  }

  const dashboardRoute = getDefaultDashboardRoute(session.user.roles);
  if (!dashboardRoute) {
    redirect("/unauthorized?reason=no_role");
    return null;
  }

  redirect(dashboardRoute);
  return null;
}

export default function HomePage({ searchParams }: HomePageProps) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background p-6">
          <LoadingState label="Redirecting to Asset-ERP..." />
        </div>
      }
    >
      <LandingRedirector searchParams={searchParams} />
    </Suspense>
  );
}
