import { type ReactNode } from "react";
import { requireAuthenticatedSession } from "@/services/auth-service/session";
import { AppShell } from "@/shared/layouts";

export default async function DashboardLayout({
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
