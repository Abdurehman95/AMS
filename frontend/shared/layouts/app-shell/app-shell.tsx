"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/features/authentication/hooks/use-auth";
import type { AuthenticatedUser } from "@/features/authentication/types/auth.types";
import {
  getNavigationForPath,
  getWorkspaceForPath,
} from "@/shared/constants/navigation";
import { type ApplicationRole } from "@/shared/constants/roles";
import { AppHeader } from "@/shared/layouts/header";
import { AppSidebar } from "@/shared/layouts/sidebar";

interface AppShellProps {
  children: ReactNode;
  initialUser?: AuthenticatedUser | null;
  initialRoles?: readonly ApplicationRole[];
}

export function AppShell({
  children,
  initialUser,
  initialRoles,
}: AppShellProps) {
  const pathname = usePathname() ?? "/";
  const { user: sessionUser, refreshSession } = useAuth();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const syncedRolesSigRef = useRef<string | null>(null);

  const effectiveUser = initialUser ?? sessionUser ?? null;
  const effectiveRoles: readonly ApplicationRole[] = useMemo(() => {
    if (initialRoles && initialRoles.length > 0) {
      return initialRoles;
    }
    if (sessionUser?.roles && sessionUser.roles.length > 0) {
      return sessionUser.roles;
    }
    if (initialUser?.roles && initialUser.roles.length > 0) {
      return initialUser.roles;
    }
    return [];
  }, [initialRoles, initialUser, sessionUser]);

  // Keep client SessionProvider synchronized when Server Component session
  // carries newly granted/refreshed roles not yet reflected in client cache.
  useEffect(() => {
    if (!initialRoles || initialRoles.length === 0 || !sessionUser?.roles) {
      return;
    }
    const serverSig = [...initialRoles].sort().join(",");
    const clientSig = [...sessionUser.roles].sort().join(",");
    if (serverSig !== clientSig && syncedRolesSigRef.current !== serverSig) {
      syncedRolesSigRef.current = serverSig;
      void refreshSession();
    }
  }, [initialRoles, refreshSession, sessionUser]);

  const workspace = useMemo(() => getWorkspaceForPath(pathname), [pathname]);

  const navGroups = useMemo(
    () => getNavigationForPath(pathname, effectiveRoles),
    [pathname, effectiveRoles],
  );

  return (
    <div className="flex min-h-screen w-full overflow-x-hidden bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground"
      >
        Skip to main content
      </a>

      <AppSidebar
        groups={navGroups}
        pathname={pathname}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileOpen}
        onMobileOpenChange={setMobileOpen}
        workspaceTitle={workspace?.title}
        workspaceDescription={workspace?.description}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <AppHeader
          pathname={pathname}
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebar={() => setSidebarCollapsed((prev) => !prev)}
          onOpenMobileNav={() => setMobileOpen(true)}
          user={effectiveUser}
          roles={effectiveRoles}
        />

        <main id="main-content" className="min-w-0 flex-1">
          {children}
        </main>
      </div>
    </div>
  );
}
