import type { ApplicationRole } from "@/shared/constants/roles";

export type ActorCategory = ApplicationRole;

export type PermissionModule =
  | "SYSTEM_ADMINISTRATION"
  | "RECEIVING_INVENTORY"
  | "ASSET_MANAGEMENT"
  | "ASSET_ASSIGNMENT"
  | "ASSET_TRANSFER"
  | "MAINTENANCE"
  | "ASSET_DISPOSAL"
  | "SOFTWARE_LICENSING"
  | "REPORTING_AUDIT";

export type PermissionActionType =
  | "READ"
  | "CREATE"
  | "UPDATE"
  | "DELETE"
  | "APPROVE"
  | "EXECUTE";

export interface PermissionDefinition {
  id: number;
  code: string;
  name: string;
  description: string | null;
  module: PermissionModule;
  actionType: PermissionActionType;
  critical: boolean;
  readOnlySafe: boolean;
}

export interface RoleSummary {
  id: number;
  name: string;
  displayName: string;
  actorCategory: ActorCategory;
  description: string | null;
  systemRole: boolean;
  active: boolean;
  permissions: string[];
  permissionDetails: PermissionDefinition[];
  usersAssignedCount: number;
  createdAt: string;
  updatedAt: string | null;
}

export interface AssignedUserSummary {
  keycloakUserId: string;
  username: string | null;
  assignedBy: string | null;
  assignedAt: string;
}

export interface RoleDetail {
  id: number;
  name: string;
  displayName: string;
  actorCategory: ActorCategory;
  description: string | null;
  systemRole: boolean;
  active: boolean;
  permissions: PermissionDefinition[];
  usersAssignedCount: number;
  assignedUsers: AssignedUserSummary[];
  createdAt: string;
  updatedAt: string | null;
}

export interface CreateRolePayload {
  name: string;
  displayName?: string;
  actorCategory: ActorCategory;
  description?: string;
  active?: boolean;
  permissionCodes: string[];
}

export interface UpdateRolePayload {
  displayName?: string;
  description?: string;
  active?: boolean;
  permissionCodes: string[];
}

export interface UserRoleAssignmentRecord {
  id: number;
  keycloakUserId: string;
  username: string | null;
  roleId: number;
  roleName: string;
  roleDisplayName: string;
  actorCategory: ActorCategory;
  assignedBy: string | null;
  assignedAt: string;
}

export interface EffectiveAccessResponse {
  subjectId: string | null;
  roles: string[];
  actorCategories: ActorCategory[];
  permissions: string[];
  custodianOnly: boolean;
}

export interface AssignUserRolesPayload {
  username?: string;
  roleIds?: number[];
  roleNames?: string[];
}

export interface UserRolesUpdatedResult {
  keycloakUserId: string;
  assignments: UserRoleAssignmentRecord[];
  effectiveAccess: EffectiveAccessResponse;
}

