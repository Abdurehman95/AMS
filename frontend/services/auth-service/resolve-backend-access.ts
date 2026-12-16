import { getServerAuthEnv } from "@/services/auth-service/env.server";
import { APPLICATION_ROLES, type ApplicationRole } from "@/shared/constants/roles";

const VALID_ACTOR_SET = new Set<string>(APPLICATION_ROLES);

export interface ResolvedBackendAccess {
  roles: ApplicationRole[];
  assignedRoles: string[];
  permissions: string[];
}

/**
 * Resolves authoritative actor categories and granted permissions for an authenticated user
 * directly from `asset-service` (`/api/v1/roles/my-access`) via the API Gateway.
 * Returns null if gateway/asset-service is unreachable or in Vitest mocks.
 */
export async function resolveBackendAccessFromToken(
  accessToken?: string | null,
): Promise<ResolvedBackendAccess | null> {
  if (!accessToken || process.env.VITEST === "true") {
    return null;
  }

  try {
    const env = getServerAuthEnv();
    const res = await fetch(`${env.apiBaseUrl}/api/v1/roles/my-access`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(1500),
    });

    if (!res.ok) {
      return null;
    }

    const body = (await res.json()) as {
      data?: {
        roles?: string[];
        actorCategories?: string[];
        permissions?: string[];
      };
    };

    const actorCategories = (body.data?.actorCategories ?? []).filter(
      (a): a is ApplicationRole => VALID_ACTOR_SET.has(a),
    );
    const assignedRoles = Array.isArray(body.data?.roles) ? body.data.roles : [];
    const permissions = Array.isArray(body.data?.permissions)
      ? body.data.permissions
      : [];

    if (actorCategories.length === 0 && assignedRoles.length === 0) {
      return null;
    }

    return {
      roles: actorCategories,
      assignedRoles,
      permissions,
    };
  } catch {
    return null;
  }
}

