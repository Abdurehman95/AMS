export interface Employee {
  id: number;
  employeeCode: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  jobTitle: string | null;
  departmentId: number | null;
  departmentCode: string | null;
  departmentName: string | null;
  keycloakUserId: string | null;
  active: boolean;
  version: number;
  createdAt: string;
  updatedAt: string | null;
}

export interface CreateEmployeePayload {
  employeeCode: string;
  fullName: string;
  email?: string;
  phone?: string;
  jobTitle?: string;
  departmentId?: number;
  keycloakUserId?: string;
}

export interface UpdateEmployeePayload {
  fullName: string;
  email?: string;
  phone?: string;
  jobTitle?: string;
  departmentId?: number;
  keycloakUserId?: string;
}

export interface CustodianSummary {
  employeeId: number;
  employeeCode: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  jobTitle: string | null;
  keycloakUserId: string;
  departmentId: number | null;
  departmentCode: string | null;
  departmentName: string | null;
  departmentActive: boolean;
  active: boolean;
  accountStatus: string;
  roles: string[];
  activeAssignedAssetCount: number;
  pendingConfirmationAssetCount: number;
}

export interface AssociateCustodianDepartmentPayload {
  departmentId: number;
  employeeCode?: string;
  fullName?: string;
  email?: string;
  phone?: string;
  jobTitle?: string;
  reason?: string;
}

export interface EmployeeDepartmentHistory {
  id: number;
  employeeId: number;
  departmentId: number;
  departmentCode: string;
  departmentName: string;
  assignedAt: string;
  endedAt: string | null;
  active: boolean;
  changedBy: string | null;
  changeReason: string | null;
}

export interface UserDepartmentSummary {
  keycloakUserId: string;
  userAccountId: number;
  employeeId: number | null;
  employeeCode: string | null;
  username: string;
  fullName: string;
  email: string | null;
  departmentId: number | null;
  departmentCode: string | null;
  departmentName: string | null;
  departmentActive: boolean;
  accountStatus: string;
  roles: string[];
  activeAssignedAssetCount: number;
  pendingConfirmationAssetCount: number;
}

export interface UpdateUserDepartmentAssociationPayload {
  departmentId?: number | null;
  username?: string;
  fullName?: string;
  email?: string;
  enabled?: boolean;
  roleNames?: string[];
  reason?: string;
}

