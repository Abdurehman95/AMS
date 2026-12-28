"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { SessionKeepAlive } from "@/features/authentication/components/session-keep-alive";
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
  const [mobileNavRoute, setMobileNavRoute] = useState<string | null>(null);
  const mobileOpen = mobileNavRoute === pathname;
  const syncedRolesSigRef = useRef<string | null>(null);
  const mainContentRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const mq = window.matchMedia("(min-width: 768px)");
    const onChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        setMobileNavRoute(null);
      }
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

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
    <div className="flex min-h-screen w-full overflow-x-clip bg-background text-foreground">
      {effectiveUser ? <SessionKeepAlive /> : null}
      <a
        href="#main-content"
        onClick={(event) => {
          event.preventDefault();
          const mainEl =
            mainContentRef.current ?? document.getElementById("main-content");
          if (mainEl instanceof HTMLElement) {
            mainEl.focus({ preventScroll: false });
          }
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
      >
        Skip to main content
      </a>

      <AppSidebar
        groups={navGroups}
        pathname={pathname}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileOpen}
        onMobileOpenChange={(open) => setMobileNavRoute(open ? pathname : null)}
        workspaceTitle={workspace?.title}
        workspaceDescription={workspace?.description}
        user={effectiveUser}
        roles={effectiveRoles}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <AppHeader
          pathname={pathname}
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebar={() => setSidebarCollapsed((prev) => !prev)}
          onOpenMobileNav={() => setMobileNavRoute(pathname)}
          user={effectiveUser}
          roles={effectiveRoles}
        />

        <main
          ref={mainContentRef}
          id="main-content"
          tabIndex={-1}
          className="min-w-0 flex-1 focus:outline-none"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
