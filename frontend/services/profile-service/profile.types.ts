import type { ApplicationRole } from "@/shared/constants/roles";

export interface UserEmployeeLink {
  id: number;
  employeeCode: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  jobTitle: string | null;
  departmentId: number | null;
  departmentCode: string | null;
  departmentName: string | null;
  active: boolean;
}

export interface UserProfileCapabilities {
  canUpdateKeycloakPersonalInfo: boolean;
  canUpdateEmployeeDirectory: boolean;
  canManageEmployeeId?: boolean;
  keycloakAccountReason: string | null;
  employeeUpdateReason: string | null;
}

export interface UserProfileData {
  id: string;
  username: string | null;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string | null;
  emailVerified: boolean | null;
  phone: string | null;
  picture: string | null;
  hasAvatar?: boolean;
  accountStatus: "ACTIVE" | "INACTIVE" | "UNKNOWN";
  roles: ApplicationRole[];
  assignedRoles: string[];
  permissions: string[];
  employee: UserEmployeeLink | null;
  keycloakAccountUrl: string;
  keycloakPasswordUrl: string;
  capabilities: UserProfileCapabilities;
}

export interface UpdateUserProfilePayload {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  employeeCode?: string;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export interface UpdateUserProfileResponse {
  profile: UserProfileData;
  updatedSources: string[];
  notes: string[];
}

