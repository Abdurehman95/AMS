import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { Building2 } from "lucide-react";
import { LogoutButton } from "@/features/authentication/components/logout-button";
import { requireAuthenticatedSession } from "@/services/auth-service/session";
import { LoadingState } from "@/shared/components/feedback/loading-state";
import { ThemeToggle } from "@/shared/components/ui/theme-toggle";

async function LauncherShell({ children }: { children: ReactNode }) {
  const session = await requireAuthenticatedSession();
  const displayName =
    session.user.name ?? session.user.username ?? "Authenticated User";

  return (
    <div className="flex min-h-screen w-full flex-col bg-background text-foreground">
      <header className="sticky top-0 z-30 flex h-(--header-height) shrink-0 items-center justify-between gap-3 border-b border-border bg-surface px-4 shadow-[0_1px_2px_rgba(37,43,53,0.04)] sm:px-6">
        <Link
          href="/workspaces"
          className="flex items-center gap-2.5 rounded-md font-semibold tracking-tight text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Building2 className="size-4" aria-hidden="true" />
          </span>
          <span className="text-sm">Asset-ERP</span>
          <span className="hidden text-xs font-normal text-muted-foreground sm:inline">
            Module Launcher
          </span>
        </Link>

        <div className="flex items-center gap-2 sm:gap-3">
          <span className="hidden max-w-48 truncate text-sm text-muted-foreground md:inline">
            {displayName}
          </span>
          <ThemeToggle />
          <LogoutButton variant="button" />
        </div>
      </header>

      <main className="min-w-0 flex-1">{children}</main>
    </div>
  );
}

export default function LauncherLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background p-6">
          <LoadingState label="Verifying authenticated session..." />
        </div>
      }
    >
      <LauncherShell>{children}</LauncherShell>
    </Suspense>
  );
}
