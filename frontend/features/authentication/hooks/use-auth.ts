"use client";

import { useMemo } from "react";
import { useSession } from "next-auth/react";
import type { ApplicationPermission } from "@/shared/constants/permissions";
import type { ApplicationRole } from "@/shared/constants/roles";
import type { AuthenticatedUser } from "@/features/authentication/types/auth.types";
import {
  canAccessRoute,
  getDefaultDashboardRoute,
  hasAnyRole,
  hasPermission,
  hasRole,
} from "@/features/authentication/utils/roles";

export function useAuth() {
  const { data: session, status, update } = useSession();

  const isSessionExpired = session?.error === "RefreshAccessTokenError";
  const isAuthenticated =
    status === "authenticated" &&
    Boolean(session?.user?.id) &&
    !isSessionExpired;

  const user: AuthenticatedUser | null = useMemo(() => {
    if (!isAuthenticated || !session?.user) {
      return null;
    }
    return {
      id: session.user.id,
      name: session.user.name ?? null,
      username: session.user.username ?? null,
      email: session.user.email ?? null,
      roles: session.user.roles ?? [],
      assignedRoles: session.user.assignedRoles,
      permissions: session.user.permissions,
    };
  }, [isAuthenticated, session]);

  return {
    user,
    roles: user?.roles ?? ([] as readonly ApplicationRole[]),
    status,
    isLoading: status === "loading",
    isAuthenticated,
    isSessionExpired,
    refreshSession: update,
    defaultDashboardRoute: getDefaultDashboardRoute(user?.roles),
  };
}

export function useAuthorization() {
  const { user, roles } = useAuth();

  return {
    roles,
    assignedRoles: user?.assignedRoles ?? roles,
    permissions: user?.permissions,
    hasRole: (role: ApplicationRole) => hasRole(roles, role),
    hasAnyRole: (allowed: readonly ApplicationRole[]) =>
      hasAnyRole(roles, allowed),
    hasPermission: (permission: ApplicationPermission) =>
      user?.permissions
        ? user.permissions.includes(permission)
        : hasPermission(roles, permission),
    canAccessRoute: (pathname: string) => canAccessRoute(roles, pathname),
  };
}

