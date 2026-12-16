import type {
  ActorCategory,
  AssignUserRolesPayload,
  CreateRolePayload,
  EffectiveAccessResponse,
  PermissionActionType,
  PermissionDefinition,
  PermissionModule,
  RoleDetail,
  RoleSummary,
  UpdateRolePayload,
  UserRoleAssignmentRecord,
  UserRolesUpdatedResult,
} from "@/entities/rbac/model/rbac.types";
import { apiClient } from "@/services/api-client";
import type { KeycloakActorUser } from "@/services/keycloak-admin/client";
import type {
  ApiResponse,
  PageResponse,
  PaginationParams,
} from "@/services/types/api.types";

export interface RoleSearchParams extends PaginationParams {
  query?: string;
  actorCategory?: ActorCategory;
  permissionCode?: string;
  active?: boolean;
}

export interface RoleAssignmentSearchParams extends PaginationParams {
  actorCategory?: ActorCategory;
  roleId?: number;
  keycloakUserId?: string;
}

export const rbacServiceClient = {
  async listPermissions(params?: {
    module?: PermissionModule;
    actionType?: PermissionActionType;
  }) {
    const response = await apiClient.get<ApiResponse<PermissionDefinition[]>>(
      "/api/v1/permissions",
      { params },
    );
    return response.data.data;
  },

  async searchRoles(params?: RoleSearchParams) {
    const response = await apiClient.get<ApiResponse<PageResponse<RoleSummary>>>(
      "/api/v1/roles",
      { params },
    );
    return response.data.data;
  },

  async getRole(id: number) {
    const response = await apiClient.get<ApiResponse<RoleDetail>>(
      `/api/v1/roles/${id}`,
    );
    return response.data.data;
  },

  async createRole(payload: CreateRolePayload) {
    const response = await apiClient.post<ApiResponse<RoleSummary>>(
      "/api/v1/roles",
      payload,
    );
    return response.data.data;
  },

  async updateRole(id: number, payload: UpdateRolePayload) {
    const response = await apiClient.put<ApiResponse<RoleSummary>>(
      `/api/v1/roles/${id}`,
      payload,
    );
    return response.data.data;
  },

  async deleteRole(id: number) {
    await apiClient.delete(`/api/v1/roles/${id}`);
  },

  async getMyAccess() {
    const response = await apiClient.get<ApiResponse<EffectiveAccessResponse>>(
      "/api/v1/roles/my-access",
    );
    return response.data.data;
  },

  async listAssignments(params?: RoleAssignmentSearchParams) {
    const response = await apiClient.get<
      ApiResponse<PageResponse<UserRoleAssignmentRecord>>
    >("/api/v1/role-assignments", { params });
    return response.data.data;
  },

  async assignUserRoles(userId: string, payload: AssignUserRolesPayload) {
    const response = await apiClient.put<ApiResponse<UserRolesUpdatedResult>>(
      `/api/v1/role-assignments/users/${encodeURIComponent(userId)}`,
      payload,
    );
    return response.data.data;
  },
};

export interface KeycloakRoleSyncOutcome {
  synced: boolean;
  message?: string;
}

export async function syncCreateKeycloakRole(
  name: string,
  description?: string | null,
): Promise<KeycloakRoleSyncOutcome> {
  try {
    const res = await fetch("/api/admin/keycloak/roles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, description: description ?? undefined }),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { detail?: string };
      return {
        synced: false,
        message: body.detail ?? `Keycloak realm sync returned HTTP ${res.status}.`,
      };
    }
    return { synced: true };
  } catch {
    return {
      synced: false,
      message: "Keycloak Admin BFF was unreachable; role saved in Asset-ERP database.",
    };
  }
}

export async function syncDeleteKeycloakRole(
  name: string,
): Promise<KeycloakRoleSyncOutcome> {
  try {
    const res = await fetch(
      `/api/admin/keycloak/roles/${encodeURIComponent(name)}`,
      { method: "DELETE" },
    );
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { detail?: string };
      return {
        synced: false,
        message: body.detail ?? `Keycloak realm role removal returned HTTP ${res.status}.`,
      };
    }
    return { synced: true };
  } catch {
    return {
      synced: false,
      message: "Keycloak Admin BFF unreachable while cleaning up realm role.",
    };
  }
}

export async function fetchKeycloakDirectoryUsers(
  search?: string,
): Promise<KeycloakActorUser[]> {
  const qs = search && search.trim() ? `?search=${encodeURIComponent(search.trim())}` : "";
  const res = await fetch(`/api/admin/keycloak/users${qs}`, {
    cache: "no-store",
  });
  const body = (await res.json().catch(() => ({}))) as {
    users?: KeycloakActorUser[];
    detail?: string;
  };
  if (!res.ok) {
    throw new Error(
      body.detail ?? `Failed to load Keycloak users (${res.status})`,
    );
  }
  return body.users ?? [];
}
