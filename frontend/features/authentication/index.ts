import type { ApplicationRole } from "@/shared/constants/roles";
import { ROLE_DASHBOARD_ROUTES } from "@/shared/constants/roles";
import { getKeycloakOidcConfig } from "@/services/auth-service/keycloak.config";

export interface AuthSessionPlaceholder {
  authenticated: false;
  subjectId: null;
  roles: ApplicationRole[];
}

export function resolveDefaultRouteForRoles(roles: readonly ApplicationRole[]): string {
  const primaryRole = roles[0];
  return primaryRole ? ROLE_DASHBOARD_ROUTES[primaryRole] : "/login";
}

export { getKeycloakOidcConfig };

