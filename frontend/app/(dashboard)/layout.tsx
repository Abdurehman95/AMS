import { Suspense, type ReactNode } from "react";
import { requireAuthenticatedSession } from "@/services/auth-service/session";
import { LoadingState } from "@/shared/components/feedback/loading-state";
import { AppShell } from "@/shared/layouts";

async function AuthenticatedDashboardShell({
  children,
}: {
  children: ReactNode;
}) {
  const session = await requireAuthenticatedSession();
  return (
    <AppShell
      initialUser={session.user}
      initialRoles={session.user.roles}
    >
      {children}
    </AppShell>
  );
}

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background p-6">
          <LoadingState label="Verifying authenticated workspace session..." />
        </div>
      }
    >
      <AuthenticatedDashboardShell>{children}</AuthenticatedDashboardShell>
    </Suspense>
  );
}
