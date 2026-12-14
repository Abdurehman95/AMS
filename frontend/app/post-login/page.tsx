import { Suspense } from "react";
import { redirect } from "next/navigation";
import { sanitizeRedirectPath } from "@/features/authentication/utils/redirect";
import {
  canAccessRoute,
  getDefaultDashboardRoute,
} from "@/features/authentication/utils/roles";
import { requireAuthenticatedSession } from "@/services/auth-service/session";
import { LoadingState } from "@/shared/components/feedback/loading-state";

interface PostLoginPageProps {
  searchParams: Promise<{
    next?: string;
  }>;
}

async function PostLoginRedirector({ searchParams }: PostLoginPageProps) {
  const session = await requireAuthenticatedSession();
  const params = await searchParams;

  const defaultRoute = getDefaultDashboardRoute(session.user.roles);
  if (!defaultRoute) {
    redirect("/unauthorized?reason=no_role");
  }

  const requestedPath = sanitizeRedirectPath(params.next, "");
  if (requestedPath && canAccessRoute(session.user.roles, requestedPath)) {
    redirect(requestedPath);
  }

  redirect(defaultRoute);
  return null;
}

export default function PostLoginPage({ searchParams }: PostLoginPageProps) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center p-6">
          <LoadingState label="Routing to your authorized workspace..." />
        </div>
      }
    >
      <PostLoginRedirector searchParams={searchParams} />
    </Suspense>
  );
}
