import {
  PROTECTED_ROUTE_ROLES,
  ROLE_PERMISSIONS,
  type ApplicationPermission,
} from "@/shared/constants/permissions";
import {
  APPLICATION_ROLES,
  ROLE_DASHBOARD_ROUTES,
  ROLE_LANDING_PRIORITY,
  type ApplicationRole,
} from "@/shared/constants/roles";

const APPLICATION_ROLE_SET: ReadonlySet<string> = new Set(APPLICATION_ROLES);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/**
 * Decodes the payload segment of a compact JWT (only after OIDC validation by Auth.js).
 */
export function parseJwtClaims(jwtToken?: string | null): Record<string, unknown> | null {
  if (!jwtToken || typeof jwtToken !== "string") {
    return null;
  }

  const segments = jwtToken.split(".");
  if (segments.length < 2) {
    return null;
  }

  try {
    const normalizedBase64 = segments[1]
      .replace(/-/g, "+")
      .replace(/_/g, "/")
      .padEnd(Math.ceil(segments[1].length / 4) * 4, "=");

    const json =
      typeof Buffer !== "undefined"
        ? Buffer.from(normalizedBase64, "base64").toString("utf8")
        : atob(normalizedBase64);
    const parsed: unknown = JSON.parse(json);
    return isRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Mirrors backend `KeycloakRealmRoleConverter.java` (`realm_access.roles`), filtering
 * strictly against valid Asset-ERP interactive roles and never granting default privileges.
 */
export function extractRealmRolesFromClaims(
  claims: Record<string, unknown> | null | undefined,
): ApplicationRole[] {
  if (!claims || !isRecord(claims)) {
    return [];
  }

  const realmAccess = claims.realm_access;
  if (!isRecord(realmAccess) || !Array.isArray(realmAccess.roles)) {
    return [];
  }

  const seen = new Set<ApplicationRole>();
  for (const rawRole of realmAccess.roles) {
    if (typeof rawRole !== "string") {
      continue;
    }
    const trimmed = rawRole.trim();
    const normalized = trimmed.startsWith("ROLE_")
      ? trimmed.slice("ROLE_".length)
      : trimmed;

    if (APPLICATION_ROLE_SET.has(normalized)) {
      seen.add(normalized as ApplicationRole);
    }
  }

  return Array.from(seen);
}

export function extractRealmRolesFromJwt(
  jwtToken?: string | null,
): ApplicationRole[] {
  return extractRealmRolesFromClaims(parseJwtClaims(jwtToken));
}

export function hasRole(
  userRoles: readonly ApplicationRole[] | undefined | null,
  role: ApplicationRole,
): boolean {
  if (!userRoles || userRoles.length === 0) {
    return false;
  }
  return userRoles.includes(role);
}

export function hasAnyRole(
  userRoles: readonly ApplicationRole[] | undefined | null,
  requiredRoles: readonly ApplicationRole[],
): boolean {
  if (!userRoles || userRoles.length === 0 || requiredRoles.length === 0) {
    return false;
  }
  return requiredRoles.some((role) => userRoles.includes(role));
}

export function hasPermission(
  userRoles: readonly ApplicationRole[] | undefined | null,
  permission: ApplicationPermission,
): boolean {
  if (!userRoles || userRoles.length === 0) {
    return false;
  }
  return userRoles.some((role) => ROLE_PERMISSIONS[role].includes(permission));
}

export function hasUserPermission(
  user:
    | {
        roles?: readonly ApplicationRole[] | null;
        permissions?: readonly string[] | null;
      }
    | null
    | undefined,
  permission: ApplicationPermission,
): boolean {
  if (!user) {
    return false;
  }
  if (user.permissions && user.permissions.length > 0) {
    return user.permissions.includes(permission);
  }
  return hasPermission(user.roles, permission);
}

export function getRequiredRolesForPath(
  pathname: string,
): readonly ApplicationRole[] | null {
  for (const entry of PROTECTED_ROUTE_ROLES) {
    if (pathname === entry.prefix || pathname.startsWith(`${entry.prefix}/`)) {
      return entry.allowedRoles;
    }
  }
  return null;
}

export function isProtectedDashboardPath(pathname: string): boolean {
  return getRequiredRolesForPath(pathname) !== null;
}

export function canAccessRoute(
  userRoles: readonly ApplicationRole[] | undefined | null,
  pathname: string,
): boolean {
  const requiredRoles = getRequiredRolesForPath(pathname);
  if (!requiredRoles) {
    return true;
  }
  return hasAnyRole(userRoles, requiredRoles);
}

/**
 * Returns the primary workspace path based on deterministic role priority,
 * or `null` when the authenticated user has zero recognized Asset-ERP roles.
 */
export function getDefaultDashboardRoute(
  userRoles: readonly ApplicationRole[] | undefined | null,
): string | null {
  if (!userRoles || userRoles.length === 0) {
    return null;
  }

  // System Administrators land directly on the Module Launcher page so they
  // can select any workspace card, while direct /admin routing remains intact.
  if (userRoles.includes("SYSTEM_ADMIN")) {
    return "/workspaces";
  }

  for (const priorityRole of ROLE_LANDING_PRIORITY) {
    if (userRoles.includes(priorityRole)) {
      return ROLE_DASHBOARD_ROUTES[priorityRole];
    }
  }

  return null;
}

